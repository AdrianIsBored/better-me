import { coreMigrations } from '@/core/db/coreMigrations';
import { runMigrations } from '@/core/db/migrations';
import { EventBus } from '@/core/events';
import type { ModuleContext } from '@/core/module';
import { ScheduleService } from '@/core/schedule/ScheduleService';
import { coreSettingsSchema, SettingsStore } from '@/core/settings';

import { createTestDb } from '../../../core/__tests__/sqljsDb';
import {
  addEntry,
  archiveFood,
  createFood,
  entriesFor,
  favouriteFoods,
  setFavourite,
  logFood,
  mealsMigrations,
  totalsFor,
  undoLast,
  updateEntry,
  updateFood,
  lastMeal,
  logBasket,
  allFoods,
} from '../data';
import { addFood, basketTotals, setAmount, setUnit } from '../basket';
import { mealsCategories, onMealsAction, requestMealReminders } from '../notifications';
import { mealsSettings } from '../settings';

const day = '2026-12-30';
const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);

async function setup() {
  const db = await createTestDb();
  await runMigrations(db, 'core', coreMigrations);
  await runMigrations(db, 'meals', mealsMigrations);
  const events = new EventBus();
  const store = new SettingsStore(db, events);
  store.registerSchema('core', coreSettingsSchema);
  store.registerSchema('meals', mealsSettings);
  const changed = jest.fn();
  const ctx = {
    moduleId: 'meals',
    db,
    events,
    schedule: new ScheduleService(db, events, store),
    progress: { changed, correct: jest.fn() },
    settingsStore: store,
    core: () => store.core(),
    requestReschedule: jest.fn(),
    settings: {
      all: () => store.all('meals'),
      get: (k: string) => store.get('meals', k),
      set: (k: string, v: unknown) => store.set('meals', k, v),
      getState: <T>(k: string, f: T) => store.getRaw('meals.state', k, f),
      setState: (k: string, v: unknown) => store.set('meals.state', k, v),
    },
  } as unknown as ModuleContext;
  const request = async (now: Date) =>
    requestMealReminders({ ...ctx, now, days: [await ctx.schedule.getDayInfo(day)] });
  return { ctx, changed, request };
}

const eggs = { name: 'Eggs', protein: 12, calories: 150, favourite: true };

describe('meals data', () => {
  it('entries keep a snapshot when the food changes or is archived', async () => {
    const { ctx } = await setup();
    const id = await createFood(ctx, eggs);
    await logFood(ctx, id, { servings: 1.5, at: at(9) });
    await updateFood(ctx, id, { ...eggs, name: 'Tofu', protein: 1 });
    await archiveFood(ctx, id);
    await logFood(ctx, id, { at: at(10) });
    const entries = await entriesFor(ctx, day);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ name: 'Eggs', protein: 18, calories: 225, meal: 'breakfast' });
  });

  it('reports both dates when an entry moves, and undoes the last one', async () => {
    const { ctx, changed } = await setup();
    const id = await addEntry(ctx, { protein: 20, calories: 200, at: at(13) });
    changed.mockClear();
    await updateEntry(ctx, id, { date: '2026-12-29' });
    expect(changed.mock.calls.map((c) => c[1])).toEqual(['2026-12-29', day]);
    await addEntry(ctx, { protein: 5, calories: 50, at: at(14) });
    await undoLast(ctx, day);
    expect(await totalsFor(ctx, day)).toEqual({ protein: 0, calories: 0 });
  });
});

describe('food menu', () => {
  it('logs everything picked at once, and undoes it as one step', async () => {
    const { ctx, changed } = await setup();
    const foods = await allFoods(ctx);
    const food = (ref: string) => foods.find((f) => f.ref === ref)!;
    await addEntry(ctx, { protein: 10, calories: 100, meal: 'lunch', at: at(12) });
    changed.mockClear();
    const items = setAmount(addFood(addFood([], food('egg')), food('chicken-breast')), food('chicken-breast').key, 150, 'grams');
    await logBasket(ctx, items, 'lunch', at(13));
    expect(changed).toHaveBeenCalledTimes(1);
    const entries = await entriesFor(ctx, day);
    expect(entries).toHaveLength(3);
    expect(entries.find((e) => e.name.startsWith('Chicken'))).toMatchObject({ servings: 1.5, grams: 150, meal: 'lunch' });
    expect(entries.find((e) => e.name === 'Egg')).toMatchObject({ servings: 1, grams: null, calories: 72 });
    await undoLast(ctx, day);
    expect(await totalsFor(ctx, day)).toEqual({ protein: 10, calories: 100 });
  });

  it('repeats the latest earlier meal as it was eaten, joining the same food', async () => {
    const { ctx } = await setup();
    const yesterday = (h: number) => new Date(2026, 11, 29, h);
    const id = await createFood(ctx, { ...eggs, grams: 100 });
    const mine = (await allFoods(ctx)).find((f) => f.ref === id)!;
    await logBasket(ctx, setAmount(setUnit(addFood([], mine), mine.key, 'grams'), mine.key, 250, 'grams'), 'dinner', yesterday(19));
    await logFood(ctx, id, { meal: 'dinner', at: yesterday(20) });
    await addEntry(ctx, { protein: 5, calories: 50, meal: 'dinner', at: yesterday(21) });
    await logFood(ctx, 'egg', { meal: 'dinner', at: at(19) });
    await updateFood(ctx, id, { ...eggs, protein: 1, grams: 100 });
    const last = await lastMeal(ctx, 'dinner', day);
    expect(last).toMatchObject({ date: '2026-12-29', items: [{ unit: 'grams', amount: 350, food: { key: mine.key, protein: 12 } }] });
    expect(last!.items).toHaveLength(1);
    await archiveFood(ctx, id);
    expect((await lastMeal(ctx, 'dinner', day))!.items[0]).toMatchObject({ amount: 350, food: { name: 'Eggs', protein: 12 } });
    expect(await lastMeal(ctx, 'breakfast', day)).toBeNull();
  });

  it('repeats a meal logged under a former food name, together with the new one', async () => {
    const { ctx } = await setup();
    const y = (h: number) => new Date(2026, 11, 29, h);
    await addEntry(ctx, { name: 'Rice, white, cooked', protein: 2.7, calories: 130, meal: 'dinner', at: y(18) });
    await logFood(ctx, 'rice-white', { meal: 'dinner', at: y(19) });
    const { items } = (await lastMeal(ctx, 'dinner', day))!;
    expect(items).toMatchObject([{ amount: 2, food: { key: 'common:rice-white', ref: 'rice-white', name: 'White rice', protein: 2.7 } }]);
  });

  it('repeats same-named entries with their real total, and can add more after the weight was removed', async () => {
    const { ctx } = await setup();
    const y = (h: number) => new Date(2026, 11, 29, h);
    await addEntry(ctx, { name: 'Stew', protein: 10, calories: 100, meal: 'dinner', at: y(18) });
    await addEntry(ctx, { name: 'Stew', protein: 30, calories: 300, meal: 'dinner', at: y(19) });
    const id = await createFood(ctx, { ...eggs, grams: 50 });
    const weighed = (await allFoods(ctx)).find((f) => f.ref === id)!;
    await logBasket(ctx, setUnit(addFood([], weighed), weighed.key, 'grams'), 'dinner', y(20));
    await updateFood(ctx, id, { ...eggs, grams: null });
    const { items } = (await lastMeal(ctx, 'dinner', day))!;
    expect(basketTotals(items)).toEqual({ protein: 52, calories: 550 });
    const now = (await allFoods(ctx)).find((f) => f.ref === id)!;
    const more = addFood(items, now);
    expect(more[1].amount).toBe(100);
    await logBasket(ctx, more, 'dinner', at(19));
    expect((await totalsFor(ctx, day)).protein).toBe(64);
  });

  it('adds weights to a 0.3.0 database without touching what is there', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'core', coreMigrations);
    await runMigrations(db, 'meals', mealsMigrations.slice(0, 1));
    await db.runAsync("INSERT INTO meals_foods (name, protein, calories) VALUES ('Eggs', 12, 150)", []);
    await runMigrations(db, 'meals', mealsMigrations);
    expect(await db.getAllAsync('SELECT name, protein, grams FROM meals_foods', [])).toEqual([{ name: 'Eggs', protein: 12, grams: null }]);
  });
});

describe('common foods', () => {
  it('logs a snapshot without adding a saved food', async () => {
    const { ctx } = await setup();
    await logFood(ctx, 'egg', { servings: 3, at: at(9) });
    expect((await entriesFor(ctx, day))[0]).toMatchObject({ name: 'Egg', servings: 3, calories: 216 });
    expect(await ctx.db.getAllAsync('SELECT * FROM meals_foods', [])).toEqual([]);
  });

  it('can be favourited beside saved foods and logged from a notification', async () => {
    const { ctx } = await setup();
    await setFavourite(ctx, { ref: 'egg' }, true);
    const id = await createFood(ctx, eggs);
    expect((await favouriteFoods(ctx)).map((f) => f.ref)).toEqual([id, 'egg']);
    expect(mealsCategories(ctx)[0].actions.map((a) => a.id)).toEqual([`fav_${id}`, 'common_egg', 'snooze']);
    await onMealsAction(ctx, 'common_egg', { date: day, topic: 'lunch' }, at(10));
    expect((await entriesFor(ctx, day))[0]).toMatchObject({ name: 'Egg', meal: 'lunch', source: 'notification' });
    await setFavourite(ctx, { ref: 'egg' }, false);
    await setFavourite(ctx, { ref: id }, false);
    expect(mealsCategories(ctx)[0].actions.map((a) => a.id)).toEqual(['snooze']);
  });
});

describe('meals notifications', () => {
  it('buttons log the named favourite into the reminder’s meal', async () => {
    const { ctx } = await setup();
    const id = await createFood(ctx, eggs);
    expect(mealsCategories(ctx)[0].actions.map((a) => a.id)).toEqual([`fav_${id}`, 'snooze']);
    await onMealsAction(ctx, `fav_${id}`, { date: day, topic: 'lunch' }, at(10));
    expect((await entriesFor(ctx, day))[0]).toMatchObject({ meal: 'lunch', source: 'notification' });
    await archiveFood(ctx, id);
    expect(mealsCategories(ctx)[0].actions.map((a) => a.id)).toEqual(['snooze']);
  });

  it('plans stable keys, reports the remaining grams and honours snooze', async () => {
    const { ctx, request } = await setup();
    await addEntry(ctx, { protein: 42, calories: 300, meal: 'breakfast', at: at(9) });
    await onMealsAction(ctx, 'snooze', { date: day, topic: 'lunch' }, at(13, 5));
    const out = await request(at(13, 6));
    expect(out.map((c) => c.key)).toEqual(
      ['snooze', 'dinner', 'dinner:followup', 'evening'].map((k) => `meals:${day}:${k}`),
    );
    expect(out.find((c) => c.key.endsWith('evening'))?.body).toBe('43 g of protein to go today.');
  });
});
