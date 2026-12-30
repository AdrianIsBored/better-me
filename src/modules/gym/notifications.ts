import type { ModuleContext, NotificationRequestContext } from '@/core/module';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from '@/core/notifications/types';
import { toDateKey, type DateKey } from '@/core/time';

import { activeWorkout, finishedOn, MODULE_ID } from './data';
import { reminderTime, SNOOZE_MIN, TRAINING } from './logic';

export const GYM_CATEGORY = 'gym_actions';

export const gymCategories: NotificationCategoryDef[] = [
  { id: GYM_CATEGORY, actions: [{ id: 'snooze', title: `Snooze ${SNOOZE_MIN} min` }] },
];

interface Snooze {
  date: DateKey;
  until: number;
}

export async function requestGymReminders(ctx: NotificationRequestContext): Promise<NotificationCandidate[]> {
  const s = ctx.settings.all();
  if (!s.remindersEnabled) return [];
  const snooze = ctx.settings.getState<Snooze | null>('snooze', null);
  const active = await activeWorkout(ctx);
  // When each day's reminder is due, so "I'm up" moving the day can't send a second one.
  const before = ctx.settings.getState<Record<DateKey, number>>('planned', {});
  const planned: Record<DateKey, number> = {};
  const out: NotificationCandidate[] = [];
  for (const day of ctx.days) {
    if (before[day.dateKey]) planned[day.dateKey] = before[day.dateKey];
    if (active?.date === day.dateKey) continue;
    if (!day.dayTypes.includes(TRAINING) || (await finishedOn(ctx, day.dateKey))) continue;
    const snoozed = snooze?.date === day.dateKey && snooze.until > ctx.now.getTime();
    if (!snoozed && before[day.dateKey] <= ctx.now.getTime()) continue;
    const fireAt = reminderTime({
      window: day.window,
      now: ctx.now,
      afterMin: s.reminderAfterMin as number,
      snoozedUntil: snoozed ? new Date(snooze.until) : null,
    });
    if (!fireAt) continue;
    planned[day.dateKey] = fireAt.getTime();
    out.push({
      key: `gym:${day.dateKey}:workout`,
      moduleId: MODULE_ID,
      fireAt,
      title: 'Gym day',
      body: 'No workout logged yet.',
      priority: Priority.normal,
      categoryId: GYM_CATEGORY,
      data: { url: '/gym', date: day.dateKey },
    });
  }
  // Only when it changed: a settings write triggers another plan.
  if (JSON.stringify(planned) !== JSON.stringify(before)) await ctx.settings.setState('planned', planned);
  return out;
}

export async function onGymAction(
  ctx: ModuleContext,
  actionId: string,
  data: Record<string, unknown>,
  now = new Date(),
): Promise<void> {
  if (actionId !== 'snooze') return;
  const date = typeof data.date === 'string' ? data.date : toDateKey(now);
  await ctx.settings.setState('snooze', { date, until: now.getTime() + SNOOZE_MIN * 60_000 });
  ctx.requestReschedule('snooze');
}
