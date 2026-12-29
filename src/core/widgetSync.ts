import Constants, { ExecutionEnvironment } from 'expo-constants';

import type { DailyProgressProps, WidgetItem } from '@/widgets/DailyProgressWidget';
import type { VerseProps } from '@/widgets/VerseWidget';

import { addDays, fromDateKey, toDateKey } from './time';

/** True in Expo Go, where the widget native module doesn't exist. */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

type WidgetHandle = {
  updateTimeline(entries: { date: Date; props: DailyProgressProps }[]): void;
};

let widget: WidgetHandle | null | undefined;

/** Last push result, shown on the widget diagnostics screen. */
export const widgetSyncStatus: { lastPushAt: number | null; lastError: string | null; lastProps: DailyProgressProps | null; loadError: string | null } = {
  lastPushAt: null,
  lastError: null,
  lastProps: null,
  loadError: null,
};

function getWidget(): WidgetHandle | null {
  if (widget !== undefined) return widget;
  if (isExpoGo) return (widget = null);
  try {
    // Lazy so Expo Go (no native widget module) never loads it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    widget = require('@/widgets/DailyProgressWidget').default as WidgetHandle;
  } catch (e) {
    console.warn('[widgets] unavailable', e);
    widgetSyncStatus.loadError = String(e);
    widget = null;
  }
  return widget;
}

/**
 * Pushes today's progress to the widget, plus a midnight entry that resets
 * the bars to zero (so the widget isn't stuck on yesterday if the app isn't opened).
 */
export function pushWidgetData(data: DailyProgressProps): void {
  const w = getWidget();
  if (!w) return;
  const props: DailyProgressProps = { ...data, url: `${Constants.expoConfig?.scheme ?? 'betterme'}://` };
  const midnight = fromDateKey(addDays(props.date || toDateKey(new Date()), 1));
  const reset: DailyProgressProps = {
    url: props.url,
    date: toDateKey(midnight),
    overall: 0,
    streak: props.streak,
    items: props.items.map((it: WidgetItem) => ({ ...it, ratio: 0, short: it.short.replace(/^[\d.,]+/, '0') })),
  };
  try {
    w.updateTimeline([
      { date: new Date(), props },
      { date: midnight, props: reset },
    ]);
    widgetSyncStatus.lastPushAt = Date.now();
    widgetSyncStatus.lastProps = props;
    widgetSyncStatus.lastError = null;
  } catch (e) {
    console.warn('[widgets] update failed', e);
    widgetSyncStatus.lastError = String(e);
  }
}

let lastNotes = '';

/** Pushes one verse entry per day; the widget switches at each midnight on its own. */
export function pushWidgetNotes(notes: { dateKey: string; text: string; caption: string }[]): void {
  if (isExpoGo) return;
  const key = JSON.stringify(notes);
  if (key === lastNotes) return; // unchanged since the last push
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const w = require('@/widgets/VerseWidget').default as {
      updateTimeline(entries: { date: Date; props: VerseProps }[]): void;
    };
    const url = `${Constants.expoConfig?.scheme ?? 'betterme'}://`;
    const list = notes.length ? notes : [{ dateKey: toDateKey(new Date()), text: '', caption: '' }];
    w.updateTimeline(
      list.map(({ dateKey, text, caption }) => ({ date: fromDateKey(dateKey), props: { text, caption, url } })),
    );
    lastNotes = key;
  } catch (e) {
    console.warn('[widgets] verse update failed', e);
    widgetSyncStatus.lastError = `Verse: ${String(e)}`;
  }
}
