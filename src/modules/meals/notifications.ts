import type { ModuleContext, NotificationRequestContext } from '@/core/module';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from '@/core/notifications/types';
import { toDateKey } from '@/core/time';

import { entriesFor, logFood, mealOffsets, MODULE_ID, notifyFoods, targetFor, totalsFor } from './data';
import {
  MAIN_MEALS,
  MEAL_LABEL,
  planMealReminders,
  shortProgress,
  type MainMeal,
  type MealReminder,
  type ReminderTopic,
} from './logic';

export const MEALS_CATEGORY = 'meals_log';
const SNOOZE_MIN = 20;
const FOLLOW_UP_MIN = 20;

interface Snooze {
  until: number;
  topic: ReminderTopic;
}

export function mealsCategories(ctx: ModuleContext): NotificationCategoryDef[] {
  return [
    {
      id: MEALS_CATEGORY,
      actions: [
        // The food id is in the action id, so the button always logs the food it names.
        ...notifyFoods(ctx).map((f) => ({
          id: typeof f.id === 'number' ? `fav_${f.id}` : `common_${f.id}`,
          title: `+ ${f.name.length > 24 ? `${f.name.slice(0, 23)}…` : f.name}`,
        })),
        { id: 'snooze', title: `Snooze ${SNOOZE_MIN} min` },
      ],
    },
  ];
}

function text(r: MealReminder, isToday: boolean, protein: number, target: number) {
  const progress = isToday ? `Protein so far: ${shortProgress(protein, target)}.` : `Protein goal: ${target} g.`;
  if (r.topic === 'evening') return { title: 'Protein check', body: `${target - protein} g of protein to go today.` };
  const meal = MEAL_LABEL[r.topic];
  const title = r.kind === 'followup' ? `Had ${meal.toLowerCase()} yet?` : `${meal} time`;
  return { title, body: progress };
}

export async function requestMealReminders(ctx: NotificationRequestContext): Promise<NotificationCandidate[]> {
  const s = ctx.settings.all();
  if (!s.remindersEnabled) return [];
  const gentle = ctx.core().intensity === 'gentle';
  const today = toDateKey(ctx.now);
  const snooze = ctx.settings.getState<Snooze | null>('snooze', null);

  const out: NotificationCandidate[] = [];
  for (const [index, day] of ctx.days.entries()) {
    const isToday = day.dateKey === today;
    const entries = isToday ? await entriesFor(ctx, day.dateKey) : [];
    const protein = isToday ? (await totalsFor(ctx, day.dateKey)).protein : 0;
    const target = targetFor(ctx, day);
    const reminders = planMealReminders({
      window: day.window,
      now: ctx.now,
      offsets: mealOffsets(ctx),
      logged: new Set(entries.map((e) => e.meal)),
      lastLogAt: entries.length ? new Date(Math.max(...entries.map((e) => e.ts))) : null,
      remainingProtein: target - protein,
      // Follow-ups only for today and tomorrow, to leave room under the shared cap.
      followUpMin: !gentle && index < 2 ? FOLLOW_UP_MIN : null,
      eveningCheck: s.eveningCheck as boolean,
      snooze: isToday && snooze ? { until: new Date(snooze.until), topic: snooze.topic } : null,
    });
    for (const r of reminders) {
      const suffix = r.kind === 'followup' ? `${r.topic}:followup` : r.kind === 'snooze' ? 'snooze' : r.topic;
      out.push({
        key: `meals:${day.dateKey}:${suffix}`,
        moduleId: MODULE_ID,
        fireAt: r.at,
        ...text(r, isToday, protein, target),
        priority: r.kind === 'followup' ? Priority.low : Priority.normal,
        categoryId: MEALS_CATEGORY,
        // Straight to the food menu, set to the meal it is about.
        data: { url: r.topic === 'evening' ? '/m/meals/add' : `/m/meals/add?meal=${r.topic}`, date: day.dateKey, topic: r.topic },
      });
    }
  }
  return out;
}

export async function onMealsAction(
  ctx: ModuleContext,
  actionId: string,
  data: Record<string, unknown>,
  now = new Date(),
): Promise<void> {
  const topic = data.topic as ReminderTopic | undefined;
  if (actionId === 'snooze') {
    await ctx.settings.setState('snooze', { until: now.getTime() + SNOOZE_MIN * 60_000, topic: topic ?? 'evening' });
    ctx.requestReschedule('snooze');
    return;
  }
  const saved = /^fav_(\d+)$/.exec(actionId)?.[1];
  const ref = saved ? Number(saved) : /^common_(.+)$/.exec(actionId)?.[1];
  if (ref === undefined) return;
  // Tapping today's lunch reminder logs lunch; anything else picks the slot from the time.
  const meal = data.date === toDateKey(now) && MAIN_MEALS.includes(topic as MainMeal) ? (topic as MainMeal) : undefined;
  await logFood(ctx, ref, { meal, source: 'notification', at: now });
}
