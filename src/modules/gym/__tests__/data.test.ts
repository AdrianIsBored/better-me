import { coreMigrations } from '@/core/db/coreMigrations';
import { runMigrations } from '@/core/db/migrations';
import { EventBus } from '@/core/events';
import type { ModuleContext } from '@/core/module';
import { ScheduleService } from '@/core/schedule/ScheduleService';
import { coreSettingsSchema, SettingsStore } from '@/core/settings';

import { createTestDb } from '../../../core/__tests__/sqljsDb';
import {
  activeWorkout,
  addSet,
  addTemplate,
  addWorkoutExercise,
  archiveExercise,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  gymDaySets,
  gymMigrations,
  listExercises,
  listRoutines,
  markWent,
  setGymDay,
  setGymWeekdays,
  startWorkout,
  syncGymRule,
  unmarkWent,
  updateExercise,
  weekSessions,
  workoutDetail,
} from '../data';
import { onGymAction, requestGymReminders } from '../notifications';
import { placesOf, planRows } from '../plan';
import { gymSettings } from '../settings';
import { gymSummary, suggestedWorkouts } from '../today';

const today = '2026-12-30'; // a Wednesday
const at = (h: number, m = 0, d = 30) => new Date(2026, 11, d, h, m);

async function setup() {
  const db = await createTestDb();
  await runMigrations(db, 'core', coreMigrations);
  await runMigrations(db, 'gym', gymMigrations);
  const events = new EventBus();
  const store = new SettingsStore(db, events);
  store.registerSchema('core', coreSettingsSchema);
  store.registerSchema('gym', gymSettings);
  const ctx = {
    moduleId: 'gym',
    db,
    events,
    schedule: new ScheduleService(db, events, store),
    progress: { changed: jest.fn(), correct: jest.fn(), record: jest.fn(), history: async () => [] },
    settingsStore: store,
    core: () => store.core(),
    requestReschedule: jest.fn(),
    settings: {
      all: () => store.all('gym'),
      get: (k: string) => store.get('gym', k),
      set: (k: string, v: unknown) => store.set('gym', k, v),
      getState: <T>(k: string, f: T) => store.getRaw('gym.state', k, f),
      setState: (k: string, v: unknown) => store.set('gym.state', k, v),
    },
  } as unknown as ModuleContext;
  const types = async (date: string) => (await ctx.schedule.getDayInfo(date)).dayTypes;
  const request = async (now: Date) =>
    requestGymReminders({ ...ctx, now, days: [await ctx.schedule.getDayInfo(today)] });
  return { ctx, types, request };
}

describe('gym days', () => {
  it('has none by default and follows the chosen weekdays', async () => {
    const { ctx, types } = await setup();
    await syncGymRule(ctx);
    expect(await types(today)).toEqual([]);
    await setGymWeekdays(ctx, [3, 1]);
    expect(await types(today)).toEqual(['training']);
    await syncGymRule(ctx, false);
    expect(await ctx.schedule.rules()).toEqual([]);
    await syncGymRule(ctx, true);
    await setGymWeekdays(ctx, []);
    expect(await ctx.schedule.rules()).toEqual([]);
  });

  it('overrides one day, keeping other types and not freezing other days', async () => {
    const { ctx, types } = await setup();
    await ctx.schedule.upsertRule({ id: 'x', owner: 'x', kind: 'dayType', label: 'travel', rule: { freq: 'daily' } });
    await setGymDay(ctx, today, true);
    expect(await types(today)).toEqual(['travel', 'training']);
    expect(await types('2027-01-06')).toEqual(['travel']);
    await setGymWeekdays(ctx, [3]);
    expect(await types('2027-01-06')).toEqual(['travel', 'training']);
    await setGymDay(ctx, today, false);
    expect(await types(today)).toEqual(['travel']);
    // Back to what the rules say: the override is cleared, so later rule changes apply.
    await setGymDay(ctx, today, true);
    await setGymWeekdays(ctx, []);
    expect(await types(today)).toEqual(['travel']);
  });
});

describe('gym workouts', () => {
  it('resumes the unfinished workout and discards an empty one', async () => {
    const { ctx } = await setup();
    const id = await startWorkout(ctx, undefined, at(9));
    expect(await startWorkout(ctx, undefined, at(10, 0, 31))).toBe(id);
    expect((await activeWorkout(ctx))?.date).toBe(today);
    expect(await finishWorkout(ctx, id, at(11))).toBe(false);
    expect(await activeWorkout(ctx)).toBeNull();
    expect(await weekSessions(ctx, today)).toEqual([]);
  });

  it('keeps name snapshots, shows last time and marks bests', async () => {
    const { ctx } = await setup();
    expect((await listExercises(ctx)).length).toBeGreaterThanOrEqual(40);
    const routine = (await addTemplate(ctx, 'Push'))!;
    expect((await listRoutines(ctx))[0].exercises).toHaveLength(5);

    const first = await startWorkout(ctx, routine, at(9, 0, 28));
    const bench = (await workoutDetail(ctx, first))!.exercises[0];
    await addSet(ctx, bench.id, { weight: 60, reps: 8 }, at(9, 5, 28));
    await finishWorkout(ctx, first, at(10, 0, 28));
    await updateExercise(ctx, bench.exerciseId, { name: 'Flat press', muscle: 'Chest', bodyweight: false });

    const second = await startWorkout(ctx, undefined, at(9));
    const weId = await addWorkoutExercise(ctx, second, bench.exerciseId);
    await addSet(ctx, weId, { weight: 62.5, reps: 8 }, at(9, 5));
    const now = (await workoutDetail(ctx, second))!.exercises[0];
    expect(now.name).toBe('Flat press');
    expect(now.sets[0].best).toBe(true);
    expect(now.last).toMatchObject({ date: '2026-12-28', sets: [{ weight: 60, reps: 8 }] });

    await archiveExercise(ctx, bench.exerciseId);
    expect((await workoutDetail(ctx, first))!.exercises[0].name).toBe('Bench press');
    await finishWorkout(ctx, second, at(10));
    expect(await weekSessions(ctx, today)).toEqual(['2026-12-28', today]);
  });
});

describe('ticking off last time’s sets', () => {
  it('stores only what was ticked, and unticking opens the row again', async () => {
    const { ctx } = await setup();
    const [exercise] = await listExercises(ctx);
    const first = await startWorkout(ctx, undefined, at(9, 0, 28));
    const before = await addWorkoutExercise(ctx, first, exercise.id);
    await addSet(ctx, before, { weight: 40, reps: 10 }, at(9, 5, 28));
    await addSet(ctx, before, { weight: 45, reps: 8 }, at(9, 10, 28));
    await finishWorkout(ctx, first, at(10, 0, 28));

    const id = await startWorkout(ctx, undefined, at(9));
    const weId = await addWorkoutExercise(ctx, id, exercise.id);
    const load = async (places?: Map<number, number>) => {
      const e = (await workoutDetail(ctx, id))!.exercises[0];
      return { sets: e.sets, rows: planRows(e.last!.sets, e.sets, places) };
    };
    const start = await load();
    expect(start.sets).toEqual([]);
    expect(start.rows).toMatchObject([{ last: { weight: 40, reps: 10 } }, { last: { weight: 45, reps: 8 } }]);

    const a = await addSet(ctx, weId, start.rows[0].last!, at(9, 5));
    const b = await addSet(ctx, weId, { weight: 47.5, reps: 8 }, at(9, 10));
    const { rows } = await load();
    expect(rows.map((r) => r.set?.id)).toEqual([a, b]);
    expect(rows.map((r) => r.set?.best)).toEqual([false, true]);
    await deleteSet(ctx, a);
    expect((await load(placesOf(rows))).rows.map((r) => r.set?.id)).toEqual([undefined, b]);
  });
});

describe('gym on Today', () => {
  it('is a goal on gym days, and suggests the workout done longest ago', async () => {
    const { ctx } = await setup();
    const day = () => ctx.schedule.getDayInfo(today);
    expect(await gymSummary(ctx, await day())).toBeNull();

    await setGymDay(ctx, today, true);
    expect(await activeWorkout(ctx)).toBeNull();
    expect(await gymSummary(ctx, await day())).toMatchObject({ value: 0, target: 1 });

    const id = await startWorkout(ctx, 'Push', at(9));
    await addSet(ctx, (await workoutDetail(ctx, id))!.exercises[0].id, { weight: 60, reps: 8 }, at(9, 5));
    await finishWorkout(ctx, id, at(10));
    expect(await gymSummary(ctx, await day())).toMatchObject({ value: 1, target: 1 });
    const names = async () => (await suggestedWorkouts(ctx)).map((w) => w.name);
    expect(await names()).toEqual(['Pull', 'Legs', 'Push']);
    expect((await suggestedWorkouts(ctx))[2].last).toBe(today);
  });
});

describe('gym reminder', () => {
  it('only on gym days without a finished workout, with snooze', async () => {
    const { ctx, request } = await setup();
    expect(await request(at(7))).toEqual([]);
    await setGymDay(ctx, today, true);
    const [r] = await request(at(7));
    expect(r).toMatchObject({ key: 'gym:2026-12-30:workout', fireAt: at(16), data: { url: '/gym' } });
    await onGymAction(ctx, 'snooze', { date: today }, at(16));
    expect((await request(at(16, 1)))[0].fireAt).toEqual(at(16, 30));
    const id = await startWorkout(ctx, undefined, at(16, 5));
    const [first] = await listExercises(ctx);
    await addSet(ctx, await addWorkoutExercise(ctx, id, first.id), { weight: 20, reps: 5 }, at(16, 6));
    await finishWorkout(ctx, id, at(16, 10));
    expect(await request(at(16, 11))).toEqual([]);
  });
});

describe('starter workouts', () => {
  it('leave nothing behind when discarded', async () => {
    const { ctx } = await setup();
    const id = await startWorkout(ctx, 'Push', at(10));
    const w = (await workoutDetail(ctx, id))!;
    expect(w.name).toBe('Push');
    expect(w.exercises.map((e) => e.name)).toContain('Bench press');
    await deleteWorkout(ctx, id);
    expect(await activeWorkout(ctx)).toBeNull();
    expect(await listRoutines(ctx)).toEqual([]);
  });
});

describe('gym day grid', () => {
  it('marks and unmarks a past day once, without touching real workouts', async () => {
    const { ctx } = await setup();
    await markWent(ctx, '2026-12-20');
    await markWent(ctx, '2026-12-20');
    expect(await gymDaySets(ctx, '2026-01-01')).toEqual(new Map([['2026-12-20', 0]]));

    const id = await startWorkout(ctx, undefined, at(10));
    const exercise = (await listExercises(ctx))[0];
    const row = await addWorkoutExercise(ctx, id, exercise.id);
    await addSet(ctx, row, { weight: 50, reps: 8 }, at(10, 5));
    expect((await gymDaySets(ctx, '2026-01-01')).has(today)).toBe(false); // still in progress
    await finishWorkout(ctx, id, at(11));
    await markWent(ctx, today);
    await unmarkWent(ctx, today);
    await unmarkWent(ctx, '2026-12-20');
    expect(await gymDaySets(ctx, '2026-01-01')).toEqual(new Map([[today, 1]]));
  });
});
