import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import type { DayInfo } from '@/core/schedule/ScheduleService';
import { toDateKey, type DateKey } from '@/core/time';

import { defaultSlot, proteinTarget, type MealOffsets, type MealSlot } from './logic';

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
];

export interface Food {
  id: number;
  name: string;
  protein: number;
  calories: number;
  favourite: number;
  archived: number;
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
}

export type FoodInput = { name: string; protein: number; calories: number; favourite: boolean };
export type Source = 'app' | 'notification';

/** Where notification button titles are cached (categories are built synchronously). */
export const NOTIFY_FOODS_KEY = 'notifyFoods';
export type NotifyFood = { id: number; name: string };

export function notifyFoods(ctx: ModuleContext): NotifyFood[] {
  return ctx.settingsStore.getRaw<NotifyFood[]>(MODULE_ID, NOTIFY_FOODS_KEY, []);
}

/** Writing outside the "state" namespace makes core re-register the notification buttons. */
export async function syncNotifyFoods(ctx: ModuleContext) {
  const next = await ctx.db.getAllAsync<NotifyFood>(
    'SELECT id, name FROM meals_foods WHERE favourite = 1 AND archived = 0 ORDER BY id LIMIT 2',
    [],
  );
  if (JSON.stringify(next) !== JSON.stringify(notifyFoods(ctx))) {
    await ctx.settingsStore.set(MODULE_ID, NOTIFY_FOODS_KEY, next);
  }
}

async function foodsChanged(ctx: ModuleContext) {
  await syncNotifyFoods(ctx);
  ctx.progress.changed(MODULE_ID, toDateKey(new Date()));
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
  const r = await ctx.db.runAsync('INSERT INTO meals_foods (name, protein, calories, favourite) VALUES (?, ?, ?, ?)', [
    f.name.trim(),
    f.protein,
    f.calories,
    f.favourite ? 1 : 0,
  ]);
  await foodsChanged(ctx);
  return r.lastInsertRowId;
}

export async function updateFood(ctx: ModuleContext, id: number, f: FoodInput) {
  await ctx.db.runAsync('UPDATE meals_foods SET name = ?, protein = ?, calories = ?, favourite = ? WHERE id = ?', [
    f.name.trim(),
    f.protein,
    f.calories,
    f.favourite ? 1 : 0,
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

export async function logFood(
  ctx: ModuleContext,
  foodId: number,
  opts: Pick<NewEntry, 'servings' | 'meal' | 'source' | 'at'> = {},
) {
  const f = await ctx.db.getFirstAsync<Food>('SELECT * FROM meals_foods WHERE id = ? AND archived = 0', [foodId]);
  if (f) await addEntry(ctx, { name: f.name, protein: f.protein, calories: f.calories, ...opts });
}

export function getEntry(ctx: ModuleContext, id: number) {
  return ctx.db.getFirstAsync<Entry>('SELECT * FROM meals_entries WHERE id = ?', [id]);
}

/** `protein` and `calories` are totals for the entry. */
export async function updateEntry(
  ctx: ModuleContext,
  id: number,
  patch: Partial<Pick<Entry, 'date' | 'meal' | 'name' | 'servings' | 'protein' | 'calories'>>,
) {
  const old = await getEntry(ctx, id);
  if (!old) return;
  const e = { ...old, ...patch };
  await ctx.db.runAsync(
    'UPDATE meals_entries SET date = ?, meal = ?, name = ?, servings = ?, protein = ?, calories = ? WHERE id = ?',
    [e.date, e.meal, e.name.trim() || 'Quick add', e.servings, e.protein, e.calories, id],
  );
  ctx.progress.changed(MODULE_ID, e.date);
  if (old.date !== e.date) ctx.progress.changed(MODULE_ID, old.date);
}

export async function deleteEntry(ctx: ModuleContext, id: number) {
  const row = await getEntry(ctx, id);
  if (!row) return;
  await ctx.db.runAsync('DELETE FROM meals_entries WHERE id = ?', [id]);
  ctx.progress.changed(MODULE_ID, row.date);
}

export async function undoLast(ctx: ModuleContext, date: DateKey) {
  const row = await ctx.db.getFirstAsync<{ id: number }>(
    'SELECT id FROM meals_entries WHERE date = ? ORDER BY id DESC LIMIT 1',
    [date],
  );
  if (row) await deleteEntry(ctx, row.id);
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

/** "1450 kcal", or "1450 / 2000 kcal" if the user switched a target on. */
export function calorieText(ctx: ModuleContext, total: number): string {
  const s = ctx.settings.all();
  return s.useCalorieTarget ? `${total} / ${s.calorieTarget} kcal` : `${total} kcal`;
}
