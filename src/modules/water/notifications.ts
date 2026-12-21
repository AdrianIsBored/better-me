import type { ModuleContext, NotificationRequestContext } from '@/core/module';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from '@/core/notifications/types';
import { formatClock, toDateKey } from '@/core/time';

import { addWater, MODULE_ID, targetFor, totalFor } from './data';
import { formatMlPlain, intervalFor, planWaterSlots } from './logic';

export const WATER_CATEGORY = 'water_log';
const SNOOZE_MIN = 20;

export function waterCategories(ctx: ModuleContext): NotificationCategoryDef[] {
  const s = ctx.settings.all();
  return [
    {
      id: WATER_CATEGORY,
      actions: [
        { id: 'log_a', title: `+${s.notifyAmountA} ml` },
        { id: 'log_b', title: `+${s.notifyAmountB} ml` },
        { id: 'snooze', title: `Snooze ${SNOOZE_MIN} min` },
      ],
    },
  ];
}

export async function requestWaterReminders(ctx: NotificationRequestContext): Promise<NotificationCandidate[]> {
  const s = ctx.settings.all();
  if (!s.remindersEnabled) return [];
  const core = ctx.core();
  const today = toDateKey(ctx.now);
  const interval = intervalFor(String(s.reminderInterval), core.intensity);
  const followUpMin = s.followUps && core.intensity !== 'gentle' ? 20 : null;
  const snoozeRaw = ctx.settings.getState<number | null>('snoozeUntil', null);

  const out: NotificationCandidate[] = [];
  for (const day of ctx.days) {
    const target = targetFor(ctx, day);
    const isToday = day.dateKey === today;
    const { total, lastTs } = isToday ? await totalFor(ctx, day.dateKey) : { total: 0, lastTs: null };
    const slots = planWaterSlots({
      window: day.window,
      now: ctx.now,
      target,
      intake: total,
      lastLogAt: lastTs ? new Date(lastTs) : null,
      intervalMin: interval,
      followUpMin,
      snoozeUntil: isToday && snoozeRaw ? new Date(snoozeRaw) : null,
    });
    for (const slot of slots) {
      const hhmm = formatClock(slot.at).replace(':', '');
      const progress = `${formatMlPlain(total)} of ${formatMlPlain(target)}`;
      const title =
        slot.kind === 'followup' ? 'Still thirsty? 💧' : slot.kind === 'snooze' ? 'Water time — snooze over 💧' : 'Time for water 💧';
      const body = isToday
        ? `${progress} so far. Aim for ~${formatMlPlain(slot.expected)} by now.`
        : `Goal today: ${formatMlPlain(target)}. Aim for ~${formatMlPlain(slot.expected)} by now.`;
      out.push({
        key: `water:${day.dateKey}:${hhmm}:${slot.kind}`,
        moduleId: MODULE_ID,
        fireAt: slot.at,
        title,
        body,
        priority: slot.kind === 'followup' ? Priority.low : Priority.normal,
        categoryId: WATER_CATEGORY,
        data: { url: '/' },
      });
    }
  }
  return out;
}

export async function onWaterAction(ctx: ModuleContext, actionId: string): Promise<void> {
  const s = ctx.settings.all();
  if (actionId === 'log_a') await addWater(ctx, s.notifyAmountA as number, 'notification');
  else if (actionId === 'log_b') await addWater(ctx, s.notifyAmountB as number, 'notification');
  else if (actionId === 'snooze') {
    await ctx.settings.setState('snoozeUntil', Date.now() + SNOOZE_MIN * 60_000);
    ctx.requestReschedule('snooze');
  }
}
