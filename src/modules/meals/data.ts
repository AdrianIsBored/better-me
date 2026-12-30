import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import type { DayInfo } from '@/core/schedule/ScheduleService';
import { toDateKey, type DateKey } from '@/core/time';

import { servingsOf, type BasketItem } from './basket';
import { COMMON_FOODS, commonFood } from './commonFoods';
import { defaultSlot, foodsByName, proteinTarget, type FoodOption, type MealOffsets, type MealSlot } from './logic';

export const MODULE_ID = 'meals';

export const mealsMigrations: Migration[] = [
  {
    version: 1,
    name: 'foods and entries',
    up: `
      CREATE TABLE meals_foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        protein REAL NOT NULL,       -- g per serving
        calories REAL NOT NULL,      -- kcal per serving
        favourite INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE meals_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,          -- YYYY-MM-DD (local)
        ts INTEGER NOT NULL,         -- epoch ms
        meal TEXT NOT NULL,          -- 'breakfast' | 'lunch' | 'dinner' | 'snack'
        name TEXT NOT NULL,          -- snapshot, so food edits don't change history
        servings REAL NOT NULL,
        protein REAL NOT NULL,       -- total for all servings
        calories REAL NOT NULL,      -- total for all servings
        source TEXT NOT NULL         -- 'app' | 'notification'
      );
      CREATE INDEX meals_entries_date ON meals_entries(date);
    `,
  },
  {
    version: 2,
    name: 'weights',
    up: `
      ALTER TABLE meals_foods ADD COLUMN grams REAL;    -- weight of one serving, if known
      ALTER TABLE meals_entries ADD COLUMN grams REAL;  -- total weight, when logged by weight
    `,
  },
];

export interface Food {
  id: number;
  name: string;
  protein: number;
  calories: number;
  favourite: number;
  archived: number;
  grams: number | null;
}

export interface Entry {
  id: number;
  date: string;
  ts: number;
  meal: MealSlot;
  name: string;
  servings: number;
  protein: number;
  calories: number;
  source: string;
  grams: number | null;
}

export type FoodInput = { name: string; protein: number; calories: number; favourite: boolean; grams?: number | null };
export type Source = 'app' | 'notification';

/** Where notification button titles are cached (categories are built synchronously). */
export const NOTIFY_FOODS_KEY = 'notifyFoods';
/** A number is a saved food, a string a common one. */
export type NotifyFood = { id: number | string; name: string };

export function notifyFoods(ctx: ModuleContext): NotifyFood[] {
  return ctx.settingsStore.getRaw<NotifyFood[]>(MODULE_ID, NOTIFY_FOODS_KEY, []);
}

/** Favourited common foods live with the settings, so they are part of backups without a new table. */
export const COMMON_FAVOURITES_KEY = 'commonFavourites';

export function commonFavourites(ctx: ModuleContext): string[] {
  return ctx.settingsStore.getRaw<string[]>(MODULE_ID, COMMON_FAVOURITES_KEY, []).filter((id) => commonFood(id));
}

export function savedOption(f: Food): FoodOption {
  return {
    key: `saved:${f.id}`,
    ref: f.id,
    name: f.name,
    keywords: '',
    serving: f.grams ? `1 serving (${f.grams} g)` : '1 serving',
    grams: f.grams ?? undefined,
    step: 0.5,
    protein: f.protein,
    calories: f.calories,
    favourite: !!f.favourite,
  };
}

/** Saved foods first, then every common food with its favourite flag. */
export async function allFoods(ctx: ModuleContext): Promise<FoodOption[]> {
  const favs = commonFavourites(ctx);
  return [
    ...(await searchFoods(ctx)).map(savedOption),
    ...COMMON_FOODS.map((f) => ({ ...f, favourite: favs.includes(f.ref) })),
  ];
}

/** Saved favourites (oldest first), then common ones in the order they were starred. */
export async function favouriteFoods(ctx: ModuleContext): Promise<FoodOption[]> {
  const saved = await ctx.db.getAllAsync<Food>(
    'SELECT * FROM meals_foods WHERE favourite = 1 AND archived = 0 ORDER BY id',
    [],
  );
  return [...saved.map(savedOption), ...commonFavourites(ctx).map((id) => ({ ...commonFood(id)!, favourite: true }))];
}

/** Writing outside the "state" namespace makes core re-register the notification buttons. */
export async function syncNotifyFoods(ctx: ModuleContext) {
  const next: NotifyFood[] = (await favouriteFoods(ctx)).slice(0, 2).map((f) => ({ id: f.ref, name: f.name }));
  if (JSON.stringify(next) !== JSON.stringify(notifyFoods(ctx))) {
    await ctx.settingsStore.set(MODULE_ID, NOTIFY_FOODS_KEY, next);
  }
}

async function foodsChanged(ctx: ModuleContext) {
  await syncNotifyFoods(ctx);
  ctx.progress.changed(MODULE_ID, toDateKey(new Date()));
}

export async function setFavourite(ctx: ModuleContext, food: Pick<FoodOption, 'ref'>, favourite: boolean) {
  if (typeof food.ref === 'number') {
    await ctx.db.runAsync('UPDATE meals_foods SET favourite = ? WHERE id = ?', [favourite ? 1 : 0, food.ref]);
  } else {
    const rest = commonFavourites(ctx).filter((id) => id !== food.ref);
    await ctx.settingsStore.set(MODULE_ID, COMMON_FAVOURITES_KEY, favourite ? [...rest, food.ref] : rest);
  }
  await foodsChanged(ctx);
}

export function foodHistory(ctx: ModuleContext) {
  return ctx.db.getAllAsync<{ name: string; count: number; last: number }>(
    'SELECT name, COUNT(*) AS count, MAX(ts) AS last FROM meals_entries GROUP BY name',
    [],
  );
}

export function searchFoods(ctx: ModuleContext, query = ''): Promise<Food[]> {
  const like = `%${query.trim().replace(/[\\%_]/g, '\\$&')}%`;
  return ctx.db.getAllAsync<Food>(
    `SELECT * FROM meals_foods WHERE archived = 0 AND name LIKE ? ESCAPE '\\'
     ORDER BY favourite DESC, name COLLATE NOCASE`,
    [like],
  );
}

export async function createFood(ctx: ModuleContext, f: FoodInput): Promise<number> {
  const r = await ctx.db.runAsync('INSERT INTO meals_foods (name, protein, calories, favourite, grams) VALUES (?, ?, ?, ?, ?)', [
    f.name.trim(),
    f.protein,
    f.calories,
    f.favourite ? 1 : 0,
    f.grams ?? null,
  ]);
  await foodsChanged(ctx);
  return r.lastInsertRowId;
}

export async function updateFood(ctx: ModuleContext, id: number, f: FoodInput) {
  await ctx.db.runAsync('UPDATE meals_foods SET name = ?, protein = ?, calories = ?, favourite = ?, grams = ? WHERE id = ?', [
    f.name.trim(),
    f.protein,
    f.calories,
    f.favourite ? 1 : 0,
    f.grams ?? null,
    id,
  ]);
  await foodsChanged(ctx);
}

export async function archiveFood(ctx: ModuleContext, id: number) {
  await ctx.db.runAsync('UPDATE meals_foods SET archived = 1 WHERE id = ?', [id]);
  await foodsChanged(ctx);
}

export function mealOffsets(ctx: ModuleContext): MealOffsets {
  const s = ctx.settings.all();
  return {
    breakfast: s.breakfastAfterMin as number,
    lunch: s.lunchAfterMin as number,
    dinner: s.dinnerAfterMin as number,
  };
}

export async function suggestedSlot(ctx: ModuleContext, at = new Date()): Promise<MealSlot> {
  const date = toDateKey(at);
  const day = await ctx.schedule.getDayInfo(date);
  return defaultSlot({ now: at, dayStart: day.window.start, offsets: mealOffsets(ctx), logged: await entriesFor(ctx, date) });
}

export interface NewEntry {
  name?: string;
  protein: number;
  calories: number;
  servings?: number;
  meal?: MealSlot;
  source?: Source;
  at?: Date;
}

/** `protein` and `calories` are per serving. */
export async function addEntry(ctx: ModuleContext, e: NewEntry): Promise<number> {
  const at = e.at ?? new Date();
  const date = toDateKey(at);
  const servings = e.servings ?? 1;
  const meal = e.meal ?? (await suggestedSlot(ctx, at));
  const r = await ctx.db.runAsync(
    `INSERT INTO meals_entries (date, ts, meal, name, servings, protein, calories, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [date, at.getTime(), meal, e.name?.trim() || 'Quick add', servings, e.protein * servings, e.calories * servings, e.source ?? 'app'],
  );
  // Logging ends any snooze.
  await ctx.settings.setState('snooze', null);
  ctx.progress.changed(MODULE_ID, date);
  return r.lastInsertRowId;
}

/** Logs a snapshot of a saved (number) or common (string) food. Returns the new entry's id. */
export async function logFood(
  ctx: ModuleContext,
  ref: number | string,
  opts: Pick<NewEntry, 'servings' | 'meal' | 'source' | 'at'> = {},
): Promise<number | undefined> {
  const f =
    typeof ref === 'number'
      ? await ctx.db.getFirstAsync<Food>('SELECT * FROM meals_foods WHERE id = ? AND archived = 0', [ref])
      : commonFood(ref);
  if (f) return addEntry(ctx, { name: f.name, protein: f.protein, calories: f.calories, ...opts });
}

/** Logs everything picked in the menu at once. The shared time makes it one step to undo. */
export async function logBasket(ctx: ModuleContext, items: readonly BasketItem[], meal: MealSlot, at = new Date()) {
  if (!items.length) return;
  const date = toDateKey(at);
  await ctx.db.runAsync(
    `INSERT INTO meals_entries (date, ts, meal, name, servings, protein, calories, source, grams)
     VALUES ${items.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
    items.flatMap((i) => {
      const n = servingsOf(i);
      return [date, at.getTime(), meal, i.food.name, n, i.food.protein * n, i.food.calories * n, 'app', i.unit === 'grams' ? i.amount : null];
    }),
  );
  // The foods are saved by now, so a failure here must not look like nothing was logged.
  await ctx.settings.setState('snooze', null).catch(() => undefined);
  ctx.progress.changed(MODULE_ID, date);
}

/** The last time this meal was logged before today, ready to go in the basket again. */
export async function lastMeal(
  ctx: ModuleContext,
  meal: MealSlot,
  today: DateKey,
): Promise<{ date: DateKey; items: BasketItem[] } | null> {
  const entries = await ctx.db.getAllAsync<Entry>(
    `SELECT * FROM meals_entries WHERE meal = ? AND name <> 'Quick add'
     AND date = (SELECT MAX(date) FROM meals_entries WHERE meal = ? AND date < ? AND name <> 'Quick add')
     ORDER BY ts, id`,
    [meal, meal, today],
  );
  if (!entries.length) return null;
  const byName = foodsByName(await allFoods(ctx));
  const sums = new Map<string, { name: string; known?: FoodOption; weighed: boolean; servings: number; protein: number; calories: number; grams: number; gramServings: number }>();
  for (const e of entries) {
    const known = byName.get(e.name);
    const key = known?.key ?? `past:${e.name}`;
    const sum = sums.get(key) ?? { name: known?.name ?? e.name, known, weighed: !!e.grams, servings: 0, protein: 0, calories: 0, grams: 0, gramServings: 0 };
    sum.servings += e.servings;
    sum.protein += e.protein;
    sum.calories += e.calories;
    const grams = e.grams ?? (known?.grams ? e.servings * known.grams : null);
    if (grams !== null) {
      sum.grams += grams;
      sum.gramServings += e.servings;
    }
    sums.set(key, sum);
  }
  // As it was eaten, even if the food was edited or removed since.
  const items = [...sums].map(([key, s]): BasketItem => {
    const grams = s.gramServings ? s.grams / s.gramServings : undefined;
    const food: FoodOption = {
      ...(s.known ?? { ref: '', keywords: '', step: 0.5, favourite: false, serving: '1 serving' }),
      key,
      name: s.name,
      grams,
      protein: s.protein / s.servings,
      calories: s.calories / s.servings,
    };
    return s.weighed && grams ? { food, unit: 'grams', amount: Math.round(grams * s.servings * 100) / 100 } : { food, unit: 'items', amount: s.servings };
  });
  return { date: entries[0].date, items };
}

export function getEntry(ctx: ModuleContext, id: number) {
  return ctx.db.getFirstAsync<Entry>('SELECT * FROM meals_entries WHERE id = ?', [id]);
}

/** Entries of that day changed or went away. */
async function edited(ctx: ModuleContext, date: DateKey) {
  await ctx.progress.correct(MODULE_ID, date, (await totalsFor(ctx, date)).protein);
  ctx.progress.changed(MODULE_ID, date);
}

/** `protein` and `calories` are totals for the entry. */
export async function updateEntry(
  ctx: ModuleContext,
  id: number,
  patch: Partial<Pick<Entry, 'date' | 'meal' | 'name' | 'servings' | 'protein' | 'calories' | 'grams'>>,
) {
  const old = await getEntry(ctx, id);
  if (!old) return;
  const e = { ...old, ...patch };
  await ctx.db.runAsync(
    'UPDATE meals_entries SET date = ?, meal = ?, name = ?, servings = ?, protein = ?, calories = ?, grams = ? WHERE id = ?',
    [e.date, e.meal, e.name.trim() || 'Quick add', e.servings, e.protein, e.calories, e.grams, id],
  );
  await edited(ctx, e.date);
  if (old.date !== e.date) await edited(ctx, old.date);
}

export async function deleteEntry(ctx: ModuleContext, id: number) {
  const row = await getEntry(ctx, id);
  if (!row) return;
  await ctx.db.runAsync('DELETE FROM meals_entries WHERE id = ?', [id]);
  await edited(ctx, row.date);
}

/** Takes back the last thing logged: one entry, or everything submitted together from the menu. */
export async function undoLast(ctx: ModuleContext, date: DateKey) {
  await ctx.db.runAsync(
    `DELETE FROM meals_entries WHERE date = ?
     AND ts = (SELECT ts FROM meals_entries WHERE date = ? ORDER BY id DESC LIMIT 1)`,
    [date, date],
  );
  await edited(ctx, date);
}

export function entriesFor(ctx: ModuleContext, date: DateKey): Promise<Entry[]> {
  return ctx.db.getAllAsync<Entry>('SELECT * FROM meals_entries WHERE date = ? ORDER BY ts DESC, id DESC', [date]);
}

export async function totalsFor(ctx: ModuleContext, date: DateKey) {
  const r = await ctx.db.getFirstAsync<{ protein: number | null; calories: number | null }>(
    'SELECT SUM(protein) AS protein, SUM(calories) AS calories FROM meals_entries WHERE date = ?',
    [date],
  );
  // Rounded so what is shown and what counts as "met" always agree.
  return { protein: Math.round(r?.protein ?? 0), calories: Math.round(r?.calories ?? 0) };
}

export function targetFor(ctx: ModuleContext, day: Pick<DayInfo, 'dayTypes'>): number {
  const s = ctx.settings.all();
  return proteinTarget({
    mode: s.targetMode as 'auto' | 'manual',
    weightKg: ctx.core().weightKg,
    gPerKg: s.gPerKg as number,
    manualG: s.manualProteinG as number,
    dayTypes: day.dayTypes,
    extraOnTrainingG: s.extraOnTrainingG as number,
  });
}

/** null unless the user switched a target on. */
export function calorieGoal(ctx: ModuleContext): number | null {
  const s = ctx.settings.all();
  return s.useCalorieTarget ? (s.calorieTarget as number) : null;
}

/** "1450 kcal", or "1450 / 2000 kcal" if the user switched a target on. */
export function calorieText(ctx: ModuleContext, total: number): string {
  const s = ctx.settings.all();
  return s.useCalorieTarget ? `${total} / ${s.calorieTarget} kcal` : `${total} kcal`;
}
