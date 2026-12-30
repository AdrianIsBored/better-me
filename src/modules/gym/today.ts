/** What Gym tells the Today screen. */
import type { DailySummary, ModuleContext } from '@/core/module';
import type { DayInfo } from '@/core/schedule/ScheduleService';

import { finishedOn, lastDone, listRoutines } from './data';
import { TEMPLATES } from './exercises';
import { suggestWorkouts, TRAINING } from './logic';

export async function gymSummary(ctx: ModuleContext, day: DayInfo): Promise<DailySummary | null> {
  if (!day.dayTypes.includes(TRAINING)) return null;
  const value = (await finishedOn(ctx, day.dateKey)) ? 1 : 0;
  return {
    value,
    target: 1,
    unit: 'workout',
    short: `${value} / 1 workout`,
  };
}

/** Workouts to offer on Today, the one that is most due first: your routines, then starter ones. */
export async function suggestedWorkouts(ctx: ModuleContext) {
  const own = (await listRoutines(ctx))
    .filter((r) => r.exercises.length)
    .map((r) => ({ from: r.id as number | string, name: r.name, exercises: r.exercises.map((e) => e.name) }));
  const starters = TEMPLATES.map((t) => ({ from: t.name as number | string, ...t }));
  return suggestWorkouts(own, starters, await lastDone(ctx));
}
