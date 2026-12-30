/** Boots the real app core with every registered module: catches problems between modules. */
import { AppCore } from '@/core/AppCore';
import { createBackup, restoreBackup, validateBackup } from '@/core/backup';
import type { NotificationOS } from '@/core/notifications/NotificationScheduler';
import type { NotificationCandidate, NotificationCategoryDef } from '@/core/notifications/types';
import { createTestDb } from '@/core/__tests__/sqljsDb';
import { modules } from '@/modules';
import { setGymDay, setGymWeekdays } from '@/modules/gym/data';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

const now = new Date(2026, 11, 30, 9, 0);

async function bootApp() {
  const db = await createTestDb();
  const pending = new Map<string, NotificationCandidate>();
  let categories: NotificationCategoryDef[] = [];
  const os = {
    getPending: async () => [...pending].map(([id, c]) => ({ id, data: c.data ?? {} })),
    schedule: async (c: NotificationCandidate, extra: Record<string, unknown>) => {
      pending.set(c.key, { ...c, data: { ...c.data, ...extra } });
      return c.key;
    },
    cancel: async (id: string) => void pending.delete(id),
    setCategories: async (c: NotificationCategoryDef[]) => {
      categories = c;
    },
  } as unknown as NotificationOS;
  const core = new AppCore(db, modules, os, () => now);
  await core.boot();
  await core.settings.set('core', 'intensity', 'persistent');
  return { db, core, pending, categories: () => categories };
}

beforeAll(() => {
  jest.useFakeTimers({ now, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});
afterAll(() => {
  jest.useRealTimers();
});

describe('all modules together', () => {
  it('has unique ids, prefixed tables and valid, unique notification categories', async () => {
    const { core, categories } = await bootApp();
    expect(new Set(modules.map((m) => m.id)).size).toBe(modules.length);
    for (const m of modules) for (const t of m.tables) expect(t.startsWith(`${m.id}_`)).toBe(true);
    await core.registerCategories();
    const ids = categories().map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^\w+$/);
  });

  it('keeps every reminder within the iOS limit without any module being crowded out', async () => {
    const { core, pending } = await bootApp();
    await setGymWeekdays(core.ctx('gym'), [0, 1, 2, 3, 4, 5, 6]); // the busiest case
    await core.scheduler.refresh();
    const all = [...pending.values()];
    expect(all.length).toBeGreaterThan(0);
    expect(all.length).toBeLessThanOrEqual(60);
    const tomorrow = new Date(2026, 11, 31, 9, 0);
    for (const m of modules.filter((x) => x.notifications)) {
      expect(all.some((c) => c.moduleId === m.id && c.fireAt < tomorrow)).toBe(true);
    }
  });

  it('gives the widgets leading numbers they can reset, and a week of text', async () => {
    const { core } = await bootApp();
    const notes: { dateKey: string; text: string }[][] = [];
    core.onWidgetNotes = (n) => notes.push(n);
    for (const { summary } of await core.todaySummaries('2026-12-30')) expect(summary.short).toMatch(/^[\d.,]+ /);
    await core.syncProgress();
    const expected = modules.some((m) => m.widgetNote) ? 7 : 0;
    expect(notes.at(-1)).toHaveLength(expected);
    expect(new Set(notes.at(-1)?.map((n) => n.text)).size).toBe(expected);
  });

  it('round-trips a backup of every module, and accepts one made before newer modules existed', async () => {
    const a = await bootApp();
    const versions = await a.core.schemaVersions();
    const backup = await createBackup(a.db, a.core.backupTables());
    const b = await bootApp();
    const valid = validateBackup(JSON.parse(JSON.stringify(backup)), versions);
    await expect(restoreBackup(b.db, valid, b.core.backupTables())).resolves.toBeDefined();

    const old = JSON.parse(JSON.stringify(backup));
    for (const m of modules.filter((x) => x.id !== 'water')) {
      for (const t of m.tables) delete old.tables[t];
      for (const key of Object.keys(old)) if (old[key] && typeof old[key] === 'object') delete old[key][m.id];
    }
    await expect(restoreBackup(b.db, validateBackup(old, versions), b.core.backupTables())).resolves.toBeDefined();
  });

  it('keeps the streak when a gym day is switched off again', async () => {
    const { core, db } = await bootApp();
    await setGymDay(core.ctx('gym'), '2026-12-30', true);
    await core.syncProgress();
    const rows = () => db.getAllAsync("SELECT * FROM daily_progress WHERE module_id = 'gym'", []);
    expect(await rows()).toHaveLength(1);
    await setGymDay(core.ctx('gym'), '2026-12-30', false);
    await core.syncProgress();
    expect(await rows()).toHaveLength(0);
  });

  it('opens the right screen for a notification tap, once', async () => {
    const { core } = await bootApp();
    const tap = { notificationId: 'n1', actionId: 'default', data: { __module: 'bible', url: '/m/bible/read' } };
    expect(await core.handleNotificationResponse(tap)).toBe('/m/bible/read');
    expect(await core.handleNotificationResponse(tap)).toBeNull();
    expect(await core.handleNotificationResponse({ ...tap, notificationId: 'n2', actionId: 'snooze' })).toBeNull();
    expect(await core.handleNotificationResponse({ ...tap, notificationId: 'n3', data: { ...tap.data, url: 'https://x' } })).toBeNull();
  });

  it('counts today in the streak as soon as the last goal is met', async () => {
    const { core } = await bootApp();
    const add = async (date: string) => {
      for (const m of ['water', 'meals', 'habits', 'gym']) await core.progress.record(m, date, 1, 1);
    };
    await add('2026-12-29');
    for (const id of ['meals', 'habits', 'gym']) await core.registry.setEnabled(id, false);
    await core.db.runAsync('INSERT INTO water_entries (date, ts, ml, source) VALUES (?, ?, ?, ?)', ['2026-12-30', now.getTime(), 5000, 'app']);
    await core.recordToday();
    expect((await core.overallStreak('2026-12-30')).current).toBe(2);
  });

  it('corrects a past day only if the app was used that day', async () => {
    const { core } = await bootApp();
    await core.progress.record('meals', '2026-12-29', 85, 85);
    await core.progress.correct('meals', '2026-12-29', 10);
    await core.progress.correct('habits', '2026-12-28', 4, 4);
    expect(await core.progress.history('meals', '2026-12-29', '2026-12-29')).toMatchObject([{ value: 10, target: 85, met: 0 }]);
    expect(await core.progress.history('habits', '2026-12-28', '2026-12-28')).toEqual([]);
  });

  it('lets a snoozed reminder be snoozed again, but handles each tap once', async () => {
    const { core } = await bootApp();
    const handled: string[] = [];
    const water = modules.find((m) => m.id === 'water')!;
    const spy = jest.spyOn(water.notifications!, 'onAction').mockImplementation(async (_c, a) => void handled.push(a));
    const tap = (at: number) => core.handleNotificationResponse({ notificationId: 'w', actionId: 'snooze', data: { __module: 'water', __at: at } });
    await tap(1);
    await tap(1);
    await tap(2);
    spy.mockRestore();
    expect(handled).toEqual(['snooze', 'snooze']);
  });
});
