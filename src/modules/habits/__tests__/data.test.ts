import { createBackup, restoreBackup } from '@/core/backup';
import { coreMigrations } from '@/core/db/coreMigrations';
import { runMigrations } from '@/core/db/migrations';
import { EventBus } from '@/core/events';
import type { ModuleContext } from '@/core/module';
import { ScheduleService } from '@/core/schedule/ScheduleService';
import { coreSettingsSchema, SettingsStore } from '@/core/settings';
import { addDays, toDateKey } from '@/core/time';

import { createTestDb } from '../../../core/__tests__/sqljsDb';
import {
  allHabits,
  checksFor,
  deleteHabit,
  habitsMigrations,
  saveHabit,
  setArchived,
  setChecked,
  summaryFor,
} from '../data';
import { onHabitsAction, requestHabitReminders } from '../notifications';
import { habitsSettings } from '../settings';

// Seeds are dated from the real clock, so the tests are too.
const today = toDateKey(new Date());
const tomorrow = addDays(today, 1);
const at = (date: string, h: number, m = 0) => {
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m);
};

async function setup() {
  const db = await createTestDb();
  await runMigrations(db, 'core', coreMigrations);
  await runMigrations(db, 'habits', habitsMigrations);
  const events = new EventBus();
  const store = new SettingsStore(db, events);
  store.registerSchema('core', coreSettingsSchema);
  store.registerSchema('habits', habitsSettings);
  const progress = { changed: jest.fn(), record: jest.fn() };
  const ctx = {
    moduleId: 'habits',
    db,
    events,
    schedule: new ScheduleService(db, events, store),
    progress,
    core: () => store.core(),
    requestReschedule: jest.fn(),
    settings: { all: () => store.all('habits') },
  } as unknown as ModuleContext;
  const request = async (now: Date, date = today) =>
    requestHabitReminders({ ...ctx, now, days: [await ctx.schedule.getDayInfo(date)] });
  return { db, ctx, store, progress, request };
}

describe('habits data', () => {
  it('seeds once, with Tretinoin not set up', async () => {
    const { db, ctx } = await setup();
    const habits = await allHabits(ctx);
    expect(habits.map((h) => h.name)).toEqual(['Brush teeth', 'Wash face', 'Tretinoin']);
    expect(habits[2].versions).toEqual([]);
    expect(await summaryFor(ctx, today)).toMatchObject({ value: 0, target: 4, short: '0 / 4 habits' });

    const backup = await createBackup(db, ['habits_habits', 'habits_checks']);
    await deleteHabit(ctx, habits[0].id);
    await runMigrations(db, 'habits', habitsMigrations);
    expect(await allHabits(ctx)).toHaveLength(2);
    await restoreBackup(db, backup, ['habits_habits', 'habits_checks']);
    expect(await allHabits(ctx)).toHaveLength(3);
  });

  it('adds the prescription check once set up, after Wash face', async () => {
    const { ctx } = await setup();
    const t = (await allHabits(ctx))[2];
    await saveHabit(ctx, t.id, { ...t, slot: 'both', schedule: { kind: 'everyN', n: 2, start: today } }, today);
    const evening = (await checksFor(ctx, today)).filter((c) => c.slot === 'evening');
    expect(evening.map((c) => c.habit.name)).toEqual(['Brush teeth', 'Wash face', 'Tretinoin']);
    expect(await checksFor(ctx, tomorrow)).toHaveLength(4);
  });

  it('ticks, unticks, and archiving keeps earlier days', async () => {
    const { ctx } = await setup();
    const [brush] = await allHabits(ctx);
    await setChecked(ctx, [{ habitId: brush.id, slot: 'morning' }], today, true);
    expect((await summaryFor(ctx, today))?.value).toBe(1);
    await setChecked(ctx, [{ habitId: brush.id, slot: 'morning' }], today, false);
    expect((await summaryFor(ctx, today))?.value).toBe(0);
    await setArchived(ctx, brush.id, true, tomorrow);
    expect(await checksFor(ctx, tomorrow)).toHaveLength(2);
    await setArchived(ctx, brush.id, false, addDays(today, 3));
    expect((await allHabits(ctx))[0].versions.map((v) => v.from)).toEqual([today, tomorrow, addDays(today, 3)]);
  });
});

describe('habits reminders', () => {
  it('groups each slot under a stable key and can hide names', async () => {
    const { request, store } = await setup();
    const out = await request(at(today, 6));
    expect(out.map((c) => c.key)).toEqual([`habits:${today}:morning`, `habits:${today}:evening`]);
    expect(out[0].body).toBe('Brush teeth, Wash face');
    await store.set('habits', 'showNames', false);
    expect((await request(at(today, 6)))[0].body).not.toMatch(/teeth/);
  });

  it('Done from yesterday’s reminder applies to that date and only to what it listed', async () => {
    const { ctx, request, progress } = await setup();
    const [morning] = await request(at(today, 6));
    await saveHabit(ctx, null, { name: 'Floss', icon: 'drop', color: '#000000', slot: 'morning', schedule: { kind: 'daily' } }, today);
    await onHabitsAction(ctx, 'done', morning.data!, at(tomorrow, 7));
    expect((await checksFor(ctx, today)).filter((c) => c.done).map((c) => c.habit.name)).toEqual(['Brush teeth', 'Wash face']);
    expect((await checksFor(ctx, tomorrow)).some((c) => c.done)).toBe(false);
    expect(progress.record).toHaveBeenCalledWith('habits', today, 2, 5);
  });

  it('snoozes 20 minutes and skips a finished slot', async () => {
    const { ctx, request } = await setup();
    const [morning] = await request(at(today, 6));
    await onHabitsAction(ctx, 'snooze', morning.data!, at(today, 8, 21));
    expect((await request(at(today, 8, 22)))[0].fireAt).toEqual(at(today, 8, 41));
    await onHabitsAction(ctx, 'done', morning.data!, at(today, 8, 30));
    expect((await request(at(today, 8, 31))).map((c) => c.key)).toEqual([`habits:${today}:evening`]);
  });
});
