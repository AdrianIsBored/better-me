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
  const progress = { changed: jest.fn(), record: jest.fn(), correct: jest.fn() };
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
    expect(out.map((c) => c.key)).toEqual(['morning', 'evening', 'morning:followup', 'evening:followup'].map((k) => `habits:${today}:${k}`));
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
    expect(progress.correct).toHaveBeenCalledWith('habits', today, 2, 5);
  });

  it('snoozes 20 minutes and skips a finished slot', async () => {
    const { ctx, request } = await setup();
    const [morning] = await request(at(today, 6));
    await onHabitsAction(ctx, 'snooze', morning.data!, at(today, 8, 21));
    expect((await request(at(today, 8, 22)))[0].fireAt).toEqual(at(today, 8, 41));
    await onHabitsAction(ctx, 'done', morning.data!, at(today, 8, 30));
    expect((await request(at(today, 8, 31))).map((c) => c.key)).toEqual([`habits:${today}:evening`, `habits:${today}:evening:followup`]);
  });
});

describe('habits follow-ups', () => {
  const MORNING = `habits:${today}:morning:followup`;
  const find = (out: Awaited<ReturnType<typeof requestHabitReminders>>, key = MORNING) => out.find((c) => c.key === key);

  it('stays planned across re-plans after the first one fired, listing only what is left', async () => {
    const { ctx, request } = await setup();
    await request(at(today, 6));
    const [brush, wash] = await allHabits(ctx);
    await setChecked(ctx, [{ habitId: brush.id, slot: 'morning' }], today, true);
    for (const m of [21, 30, 39]) {
      const f = find(await request(at(today, 8, m)))!;
      expect(f).toMatchObject({ fireAt: at(today, 8, 40), priority: 10, body: 'Wash face', data: { habitIds: [wash.id] } });
    }
    expect(find(await request(at(today, 8, 41)))).toBeUndefined();
  });

  it('Done on either one finishes the slot', async () => {
    for (const key of [`habits:${today}:morning`, MORNING]) {
      const { ctx, request } = await setup();
      const sent = find(await request(at(today, 6)), key)!;
      await onHabitsAction(ctx, 'done', sent.data!, at(today, 8, 25));
      expect((await request(at(today, 8, 26))).some((c) => c.key.includes(':morning'))).toBe(false);
    }
  });

  it('moves with a snooze of the first one, and does not repeat after its own', async () => {
    const { ctx, request } = await setup();
    const data = find(await request(at(today, 6)))!.data!;
    await onHabitsAction(ctx, 'snooze', data, at(today, 8, 25));
    expect(find(await request(at(today, 8, 25)))?.fireAt).toEqual(at(today, 9, 5));
    expect(find(await request(at(today, 8, 50)))?.fireAt).toEqual(at(today, 9, 5));
    await onHabitsAction(ctx, 'snooze', data, at(today, 9, 6));
    const out = await request(at(today, 9, 6));
    expect(out[0].fireAt).toEqual(at(today, 9, 26));
    expect(find(out)).toBeUndefined();
    expect(find(await request(at(today, 9, 27)))).toBeUndefined();
  });

  it('is left out when switched off, in the gentle style, and after tomorrow', async () => {
    const { store, request } = await setup();
    const count = async (date = today) => (await request(at(today, 6), date)).filter((c) => c.key.endsWith(':followup')).length;
    expect(await count()).toBe(2);
    expect(await count(tomorrow)).toBe(2);
    expect(await count(addDays(today, 2))).toBe(0);
    await store.set('core', 'intensity', 'gentle');
    expect(await count()).toBe(0);
    await store.set('core', 'intensity', 'balanced');
    await store.set('habits', 'followUp', false);
    expect(await count()).toBe(0);
  });

  it('upgrades an install that already sent the first one', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'habits', habitsMigrations.slice(0, 2));
    await db.runAsync('INSERT INTO habits_reminders (date, slot, planned_at) VALUES (?, ?, ?)', [today, 'morning', 1]);
    expect(await runMigrations(db, 'habits', habitsMigrations)).toEqual([3]);
    expect(await db.getAllAsync('SELECT planned_at, followup_at FROM habits_reminders', [])).toEqual([{ planned_at: 1, followup_at: null }]);
  });
});

describe('habits on past days', () => {
  it('keeps an archived habit in the goal of earlier days', async () => {
    const { ctx, progress } = await setup();
    const [brush, wash] = await allHabits(ctx);
    await setArchived(ctx, brush.id, true, tomorrow);
    await setChecked(ctx, [{ habitId: wash.id, slot: 'morning' }], today, true, { now: at(addDays(today, 2), 9) });
    expect(progress.correct).toHaveBeenCalledWith('habits', today, 1, 4);
  });
});
