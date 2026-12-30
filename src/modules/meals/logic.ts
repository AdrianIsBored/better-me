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

const mealTime = (window: DayWindow, offsets: MealOffsets, meal: MainMeal) => window.start.getTime() + offsets[meal] * 60_000;

/** How long after its planned time a meal is still suggested. */
const DUE_FOR_MS = 3 * 3_600_000;

/** The main meal whose time it is, unless it (or one planned after it) is already logged. */
export function dueMeal(a: { window: DayWindow; now: Date; offsets: MealOffsets; logged: ReadonlySet<MealSlot> }): MainMeal | null {
  const now = a.now.getTime();
  const end = a.window.end.getTime();
  if (now >= end) return null;
  const planned = MAIN_MEALS.map((meal) => ({ meal, at: mealTime(a.window, a.offsets, meal) }));
  const due = planned.filter((m) => m.at <= now).sort((x, y) => y.at - x.at)[0];
  if (!due || now - due.at >= DUE_FOR_MS) return null;
  return planned.some((m) => m.at >= due.at && a.logged.has(m.meal)) ? null : due.meal;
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
    const t = mealTime(a.window, a.offsets, meal);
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

/** Anything that can be logged by the serving: a saved food or a bundled one. */
export interface FoodOption {
  /** Unique across both sources. */
  key: string;
  /** Row id of a saved food, or the id of a common food. */
  ref: number | string;
  name: string;
  /** What it was called before; entries logged back then still carry that name. */
  formerName?: string;
  keywords: string;
  category?: string;
  /** e.g. "1 large egg"; saved foods have none. */
  serving?: string;
  /** What one serving weighs. Without it, only servings can be counted. */
  grams?: number;
  /** How much one wheel click changes the servings. */
  step: number;
  /** Per serving. */
  protein: number;
  calories: number;
  favourite: boolean;
}

/** Every typed word must appear in the name or keywords. Favourites, then names starting with the query, then as given. */
export function searchOptions<T extends FoodOption>(foods: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  const rank = (f: T) => (f.favourite ? 0 : 2) + (f.name.toLowerCase().startsWith(q) ? 0 : 1);
  const matching = (text: (f: T) => string) =>
    foods.filter((f) => words.every((w) => text(f).toLowerCase().includes(w)));
  const direct = matching((f) => `${f.name} ${f.keywords}`);
  // Categories only as a fallback ("fruit"): otherwise "egg" would list all of "Eggs & dairy".
  return (direct.length ? direct : matching((f) => f.category ?? ''))
    .sort((a, b) => rank(a) - rank(b));
}

/** Finds foods by the name an entry was logged under. Current names win over former ones, then earlier foods over later. */
export function foodsByName<T extends FoodOption>(foods: readonly T[]): Map<string, T> {
  const byName = new Map<string, T>();
  for (const f of foods) if (!byName.has(f.name)) byName.set(f.name, f);
  for (const f of foods) if (f.formerName && !byName.has(f.formerName)) byName.set(f.formerName, f);
  return byName;
}

/**
 * The most recently logged foods, then the most often logged ones. History is
 * matched by name, and a renamed food counts under both of its names.
 */
export function recentAndFrequent<T extends FoodOption>(
  history: readonly { name: string; count: number; last: number }[],
  foods: readonly T[],
  recent = 4,
  total = 8,
): T[] {
  const byName = foodsByName(foods);
  const merged = new Map<string, { food: T; count: number; last: number }>();
  for (const h of history) {
    const food = byName.get(h.name);
    if (!food) continue;
    const before = merged.get(food.key);
    merged.set(food.key, { food, count: h.count + (before?.count ?? 0), last: Math.max(h.last, before?.last ?? 0) });
  }
  const known = [...merged.values()];
  const newest = [...known].sort((a, b) => b.last - a.last).slice(0, recent);
  const often = known.filter((h) => !newest.includes(h)).sort((a, b) => b.count - a.count || b.last - a.last);
  return [...newest, ...often].slice(0, total).map((h) => h.food);
}

/** Values for one serving, from a label that may give them per 100 g. Without a weight, 100 g is the serving. */
export function perServing(v: { protein: number; calories: number; grams: number | null; per100: boolean }) {
  if (!v.per100) return { protein: v.protein, calories: v.calories, grams: v.grams };
  const grams = v.grams ?? 100;
  const scale = (n: number) => Math.round(n * grams) / 100;
  return { protein: scale(v.protein), calories: scale(v.calories), grams };
}

/** Servings move in quarters, so they keep two decimals. */
export function formatServings(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function formatAmount(n: number): string {
  return String(Math.round(n * 10) / 10);
}
