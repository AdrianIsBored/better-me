/** Cases found in review, on the real core: midnight, late wake-ups, quiet hours, pauses and backfilled days. */
import { createTestDb } from '@/core/__tests__/sqljsDb';
import { AppCore } from '@/core/AppCore';
import type { ModuleContext } from '@/core/module';
import type { NotificationCandidate } from '@/core/notifications/types';
import { modules } from '@/modules';
import * as G from '@/modules/gym/data';
import * as H from '@/modules/habits/data';
import { dayState, habitStreak, isDue, latestSchedule } from '@/modules/habits/logic';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

const DAY = '2026-12-30';
const GYM = `gym:${DAY}:workout`;
const EVENING = `habits:${DAY}:evening`;
let now: Date;
const clock = (day: number, h: number, m = 0) => {
  now = new Date(2026, 11, day, h, m);
  jest.setSystemTime(now);
};

async function boot() {
  const db = await createTestDb();
  const pending = new Map<string, NotificationCandidate>();
  const os = {
    getPending: async () => [...pending].map(([id, c]) => ({ id, data: c.data ?? {} })),
    schedule: async (c: NotificationCandidate, extra: object) => {
      pending.set(c.key, { ...c, data: { ...c.data, ...extra } });
      return c.key;
    },
    cancel: async (id: string) => void pending.delete(id),
    setCategories: async () => undefined,
  };
  const core = new AppCore(db, modules, os as never, () => now);
  await core.boot();
  /** Re-plans; like iOS, delivered reminders have left the pending list. */
  const plan = async () => {
    for (const [k, c] of pending) if (c.fireAt <= now) pending.delete(k);
    await core.scheduler.refresh();
  };
  const met = async () => (await core.progress.history('gym', DAY, DAY))[0]?.met;
  return { core, pending, plan, met, at: (k: string) => pending.get(k)?.fireAt, gym: core.ctx('gym'), habits: core.ctx('habits') };
}

async function train(ctx: ModuleContext) {
  const id = await G.startWorkout(ctx, undefined, now);
  const [exercise] = await G.listExercises(ctx);
  await G.addSet(ctx, await G.addWorkoutExercise(ctx, id, exercise.id), { weight: 50, reps: 5 }, now);
  return id;
}

beforeAll(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});
afterAll(() => jest.useRealTimers());

describe('gym', () => {
  it('counts a workout finished after midnight, and backfilled days, on the right day', async () => {
    clock(30, 23, 30);
    const { core, gym, met } = await boot();
    await G.setGymDay(gym, DAY, true);
    const id = await train(gym);
    await core.syncProgress();
    expect(await met()).toBe(0);
    clock(31, 0, 20);
    await G.finishWorkout(gym, id, now);
    expect(await met()).toBe(1);
    await G.deleteWorkout(gym, id);
    expect(await met()).toBe(0);
    await G.markWent(gym, DAY);
    expect(await met()).toBe(1);
    await G.unmarkWent(gym, DAY);
    expect(await met()).toBe(0);
  });

  it('a real workout replaces a hand-marked day, and a day never counts twice', async () => {
    clock(30, 9);
    const { gym } = await boot();
    const id = await train(gym);
    await G.markWent(gym, DAY);
    await G.finishWorkout(gym, id, now);
    expect((await G.finishedOn(gym, DAY))?.id).toBe(id);
    expect(await G.weekSessions(gym, DAY)).toHaveLength(1);
    await G.unmarkWent(gym, DAY);
    expect(await G.finishedOn(gym, DAY)).not.toBeNull();
  });

  it('can remove a hand-marked day that has an exercise but no sets', async () => {
    clock(30, 9);
    const { gym } = await boot();
    await G.markWent(gym, '2026-12-20');
    await G.addWorkoutExercise(gym, (await G.finishedOn(gym, '2026-12-20'))!.id, 1);
    await G.unmarkWent(gym, '2026-12-20');
    expect(await G.finishedOn(gym, '2026-12-20')).toBeNull();
  });

  it('is not reminded mid-workout, nor twice after a late "I’m up"', async () => {
    clock(30, 7);
    const { core, gym, plan, at } = await boot();
    await G.setGymDay(gym, DAY, true);
    await plan();
    const planned = at(GYM)!;
    expect(planned).toBeDefined();
    now = new Date(planned.getTime() + 30 * 60_000);
    jest.setSystemTime(now);
    await plan();
    await core.schedule.markAwake(now);
    await plan();
    expect(at(GYM)).toBeUndefined();

    clock(30, 7);
    const b = await boot();
    await G.setGymDay(b.gym, DAY, true);
    await train(b.gym);
    await b.plan();
    expect(b.at(GYM)).toBeUndefined();
  });

  it('closes a forgotten workout on its own day', async () => {
    clock(28, 18);
    const { gym } = await boot();
    const id = await train(gym);
    clock(28, 20);
    await G.closeStaleWorkout(gym, now);
    expect((await G.activeWorkout(gym))?.id).toBe(id);
    clock(30, 9);
    await G.closeStaleWorkout(gym, now);
    expect(await G.activeWorkout(gym)).toBeNull();
    expect((await G.finishedOn(gym, '2026-12-28'))?.id).toBe(id);
  });

  it('switching Gym off drops a one-off gym day', async () => {
    clock(30, 9);
    const { core, gym } = await boot();
    await G.setGymDay(gym, DAY, true);
    await core.registry.setEnabled('gym', false);
    for (let i = 0; i < 20; i++) await new Promise<void>((r) => setImmediate(() => r()));
    expect((await core.schedule.getDayInfo(DAY)).dayTypes).toEqual([]);
  });
});

describe('habits', () => {
  it('an explicit snooze survives quiet hours and midnight', async () => {
    clock(30, 7, 30);
    const { core, pending, plan, at } = await boot();
    await plan();
    const { data } = pending.get(EVENING)!;
    clock(30, 23, 50);
    await plan();
    await core.handleNotificationResponse({ notificationId: 'x', actionId: 'snooze', data: data! } as never);
    await plan();
    expect(at(EVENING)).toEqual(new Date(2026, 11, 31, 0, 10));
    clock(31, 0, 2);
    await plan();
    expect(at(EVENING)).toEqual(new Date(2026, 11, 31, 0, 10));
  });

  it('keeps an evening reminder planned for after midnight', async () => {
    clock(30, 20);
    const { core, plan, at } = await boot();
    await core.settings.set('core', 'bedtime', '01:00');
    await core.settings.set('core', 'quietStart', '02:00');
    await core.settings.set('habits', 'eveningBeforeMin', 30);
    await plan();
    expect(at(EVENING)).toEqual(new Date(2026, 11, 31, 0, 30));
    clock(31, 0, 5);
    await plan();
    expect(at(EVENING)).toEqual(new Date(2026, 11, 31, 0, 30));
  });

  it('an early "I’m up" moves the morning reminder to the end of quiet hours', async () => {
    clock(31, 5, 50);
    const { core, plan, at } = await boot();
    clock(31, 6);
    await core.schedule.markAwake(now);
    await plan();
    expect(at('habits:2026-12-31:morning')).toEqual(new Date(2026, 11, 31, 7, 0));
  });

  it('restoring brings back the schedule that was paused, even when both happened on one day', async () => {
    clock(30, 9);
    const { habits } = await boot();
    const [, wash, tret] = await H.allHabits(habits);
    await H.saveHabit(habits, tret.id, { ...tret, schedule: { kind: 'everyN', n: 2, start: '2026-12-01' } }, '2026-12-01');
    await H.saveHabit(habits, tret.id, { ...tret, schedule: { kind: 'weekly', days: [1, 4] } }, DAY);
    for (const h of [tret, wash]) {
      await H.setArchived(habits, h.id, true, DAY);
      await H.setArchived(habits, h.id, false, '2027-01-05');
    }
    const after = await H.allHabits(habits);
    expect(latestSchedule(after[2])).toEqual({ kind: 'weekly', days: [1, 4] });
    expect(isDue(after[2], '2027-01-01')).toBe(false);
    expect(isDue(after[1], '2027-01-06')).toBe(true);
  });

  it('changing the time of day keeps earlier days and the streak', async () => {
    clock(30, 9);
    const { habits } = await boot();
    const input = { name: 'Vitamin', icon: 'pill', color: '#000000', schedule: { kind: 'daily' as const } };
    await H.saveHabit(habits, null, { ...input, slot: 'morning' }, '2026-12-25');
    const { id } = (await H.allHabits(habits)).at(-1)!;
    for (let d = 25; d <= 29; d++) await H.setChecked(habits, [{ habitId: id, slot: 'morning' }], `2026-12-${d}`, true);
    await H.saveHabit(habits, id, { ...input, slot: 'both' }, DAY);
    const h = (await H.allHabits(habits)).at(-1)!;
    const done = await H.doneBetween(habits, '2026-12-01', DAY);
    expect(dayState(h, '2026-12-26', DAY, done)).toBe('done');
    expect(habitStreak(h, DAY, done)).toBe(5);
  });

  it('reorders in one step', async () => {
    clock(30, 9);
    const { habits } = await boot();
    const [a] = await H.allHabits(habits);
    await H.moveHabit(habits, a.id, 1);
    expect((await H.allHabits(habits)).map((h) => h.name)).toEqual(['Wash face', 'Brush teeth', 'Tretinoin']);
  });
});
