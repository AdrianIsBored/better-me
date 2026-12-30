import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { modules } from '@/modules';

import { AppCore } from './AppCore';
import type { AppEvents } from './events';
import { ensurePermission, expoNotificationsOS } from './notifications/expoNotificationsOS';
import { pushWidgetData, pushWidgetNotes } from './widgetSync';

const CoreContext = createContext<AppCore | null>(null);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Path from a tapped notification, waiting for the screens to mount (cold start). */
let pendingPath: string | null = null;
let screensReady = false;

function openPath(path: string | null) {
  if (!path) return;
  if (!screensReady) {
    pendingPath = path;
    return;
  }
  // The tabs are underneath whatever is open; without this they would open again on top of it.
  if (!path.startsWith('/m/') && router.canDismiss()) router.dismissAll();
  router.navigate(path as Href);
}

let singleton: Promise<AppCore> | null = null;

async function createCore(): Promise<AppCore> {
  const db = await openDatabaseAsync('better-me.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const core = new AppCore(db, modules, expoNotificationsOS);
  core.onWidgetData = pushWidgetData;
  core.onWidgetNotes = pushWidgetNotes;
  await core.boot();

  // Notification taps/buttons — including ones that launched the app.
  const handle = (r: Notifications.NotificationResponse) =>
    core
      .handleNotificationResponse({
        notificationId: r.notification.request.identifier,
        actionId: r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? 'default' : r.actionIdentifier,
        data: (r.notification.request.content.data ?? {}) as Record<string, unknown>,
      })
      .then(openPath)
      .catch((e) => console.warn('[core] notification response failed', e));
  Notifications.addNotificationResponseReceivedListener(handle);
  const last = await Notifications.getLastNotificationResponseAsync();
  if (last) await handle(last);

  await ensurePermission(true);
  core.events.emit('app:foreground', {});
  AppState.addEventListener('change', (s) => {
    if (s === 'active') core.events.emit('app:foreground', {});
  });
  return core;
}

export function getCore(): Promise<AppCore> {
  singleton ??= createCore();
  return singleton;
}

export function CoreProvider({ children, fallback }: { children: ReactNode; fallback: (error?: Error) => ReactNode }) {
  const [core, setCore] = useState<AppCore | null>(null);
  const [error, setError] = useState<Error>();
  useEffect(() => {
    getCore().then(setCore, (e: Error) => {
      console.error(e);
      setError(e);
    });
  }, []);
  useEffect(() => {
    if (!core) return;
    // Next tick: the navigator has to finish mounting first.
    const timer = setTimeout(() => {
      screensReady = true;
      const path = pendingPath;
      pendingPath = null;
      openPath(path);
    }, 0);
    return () => clearTimeout(timer);
  }, [core]);
  if (!core) return <>{fallback(error)}</>;
  return <CoreContext.Provider value={core}>{children}</CoreContext.Provider>;
}

export function useCore(): AppCore {
  const c = useContext(CoreContext);
  if (!c) throw new Error('useCore must be used inside <CoreProvider>');
  return c;
}

const DATA_EVENTS: (keyof AppEvents)[] = [
  'progress:changed',
  'settings:changed',
  'module:toggled',
  'schedule:changed',
  'backup:imported',
  'app:foreground',
];

/** A number that changes whenever any of the given events fire — use it as an effect dependency. */
export function useRefreshKey(events: (keyof AppEvents)[] = DATA_EVENTS): number {
  const core = useCore();
  const [key, setKey] = useState(0);
  const eventsRef = useRef(events);
  useEffect(() => {
    const offs = eventsRef.current.map((e) => core.events.on(e, () => setKey((k) => k + 1)));
    return () => offs.forEach((off) => off());
  }, [core]);
  return key;
}

/** Runs an async loader and re-runs it when refreshKey changes. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let alive = true;
    load().then(
      (v) => alive && setValue(v),
      (e) => console.warn('[useAsync]', e),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
