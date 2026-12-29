/** Pure Meals & Protein logic (unit-tested). No React, no database. */
import type { DayWindow } from '@/core/schedule/dayWindow';

export const TRAINING_DAY_TYPE = 'training';
export const MAIN_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export const MEAL_SLOTS = [...MAIN_MEALS, 'snack'] as const;
export type MainMeal = (typeof MAIN_MEALS)[number];
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const MEAL_LABEL: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

/** Minutes after the start of the day window at which each meal is expected. */
export type MealOffsets = Record<MainMeal, number>;

export function proteinTarget(args: {
  mode: 'auto' | 'manual';
  weightKg: number;
  gPerKg: number;
  manualG: number;
  dayTypes: string[];
  extraOnTrainingG: number;
}): number {
  // The tiny epsilon keeps exact halves (e.g. 62.5) rounding up despite float error.
  const base = args.mode === 'manual' ? Math.round(args.manualG) : Math.round((args.weightKg * args.gPerKg) / 5 + 1e-9) * 5;
  const extra = args.dayTypes.includes(TRAINING_DAY_TYPE) ? Math.round(args.extraOnTrainingG) : 0;
  return base + extra;
}

/** Starts with the current number: the widget resets that leading number at midnight. */
export function shortProgress(current: number, target: number): string {
  return `${Math.round(current)} / ${target} g`;
}

/**
 * The meal a new entry most likely belongs to. The time since the day started
 * picks a main meal; if that meal was already logged a while ago, it's a snack.
 */
export function defaultSlot(args: {
  now: Date;
  dayStart: Date;
  offsets: MealOffsets;
  logged: { meal: MealSlot; ts: number }[];
}): MealSlot {
  const { lunch, dinner } = args.offsets;
  const elapsed = (args.now.getTime() - args.dayStart.getTime()) / 60_000;
  if (elapsed >= dinner + 180) {
    return args.logged.some((e) => e.meal === 'dinner') ? 'snack' : 'dinner';
  }
  const meal: MainMeal = elapsed < lunch - 60 ? 'breakfast' : elapsed < dinner - 90 ? 'lunch' : 'dinner';
  const same = args.logged.filter((e) => e.meal === meal);
  if (same.length === 0) return meal;
  // Several foods tapped in one sitting stay in the same meal.
  const latest = Math.max(...same.map((e) => e.ts));
  return args.now.getTime() - latest <= 60 * 60_000 ? meal : 'snack';
}

export type ReminderTopic = MainMeal | 'evening';

export interface MealReminder {
  kind: 'meal' | 'followup' | 'evening' | 'snooze';
  topic: ReminderTopic;
  at: Date;
}

export interface PlanArgs {
  window: DayWindow;
  now: Date;
  offsets: MealOffsets;
  /** Meals already logged (empty for future days). */
  logged: ReadonlySet<MealSlot>;
  /** Time of the last log today, or null. */
  lastLogAt: Date | null;
  /** Grams of protein still short of the goal. */
  remainingProtein: number;
  /** Minutes after an ignored meal reminder to nudge once more; null = never. */
  followUpMin: number | null;
  eveningCheck: boolean;
  snooze: { until: Date; topic: ReminderTopic } | null;
}

export const EVENING_BEFORE_END_MIN = 120;

/** Reminders for one day. Nothing is planned outside the day window. */
export function planMealReminders(a: PlanArgs): MealReminder[] {
  const start = a.window.start.getTime();
  const end = a.window.end.getTime();
  const now = a.now.getTime();
  const snoozeEnd = a.snooze && a.snooze.until.getTime() > now ? a.snooze.until.getTime() : null;
  const out: MealReminder[] = [];
  const add = (kind: MealReminder['kind'], topic: ReminderTopic, t: number) => {
    if (t > now && t >= start && t <= end) out.push({ kind, topic, at: new Date(t) });
  };
  const silenced = (t: number) => snoozeEnd !== null && t < snoozeEnd;

  for (const meal of MAIN_MEALS) {
    if (a.logged.has(meal)) continue;
    const t = start + a.offsets[meal] * 60_000;
    if (t > end) continue;
    if (!silenced(t)) add('meal', meal, t);
    const loggedSince = a.lastLogAt !== null && a.lastLogAt.getTime() >= t;
    if (a.followUpMin !== null && !loggedSince && !silenced(t)) add('followup', meal, t + a.followUpMin * 60_000);
  }

  const evening = end - EVENING_BEFORE_END_MIN * 60_000;
  if (a.eveningCheck && a.remainingProtein > 0 && !silenced(evening)) add('evening', 'evening', evening);

  if (snoozeEnd !== null && a.snooze) {
    const { topic } = a.snooze;
    const stillNeeded = topic === 'evening' ? a.remainingProtein > 0 : !a.logged.has(topic);
    if (stillNeeded) add('snooze', topic, snoozeEnd);
  }
  return out.sort((x, y) => x.at.getTime() - y.at.getTime());
}

/** Parses typed numbers, accepting a decimal comma. Null if not a number in 0…max. */
export function parseAmount(text: string, max: number): number | null {
  const s = text.trim().replace(',', '.');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return n <= max ? n : null;
}

export const LIMITS = { protein: 500, calories: 10_000, servings: 20 } as const;

export function formatAmount(n: number): string {
  return String(Math.round(n * 10) / 10);
}
