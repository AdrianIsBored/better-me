import { addFood, amountText, basketTotals, gramsOf, replaceFood, setAmount, setUnit, wheelFor } from '../basket';
import { COMMON_FOODS, commonFood } from '../commonFoods';
import { DEFAULT_ICON, foodIcon } from '../foodIcons';
import { perServing } from '../logic';

const egg = commonFood('egg')!;
const chicken = commonFood('chicken-breast')!;

describe('basket', () => {
  it('counts eggs, weighs chicken, and adds a serving per tap', () => {
    const items = addFood(addFood(addFood(addFood([], egg), egg), chicken), chicken);
    expect(items.map(amountText)).toEqual(['2 ×', '200 g']);
    expect(basketTotals(items)).toEqual({
      protein: Math.round(2 * egg.protein + 2 * chicken.protein),
      calories: 2 * egg.calories + 2 * chicken.calories,
    });
  });

  it('counts pots and scoops even though their label starts with a weight', () => {
    expect(addFood([], commonFood('greek-yogurt')!)[0].unit).toBe('items');
    expect(addFood([], commonFood('cheddar')!)[0]).toMatchObject({ unit: 'grams', amount: 30 });
  });

  it('keeps the quantity when switching units', () => {
    const three = setAmount(addFood([], egg), egg.key, 3, 'items');
    const grams = setUnit(three, egg.key, 'grams');
    expect(grams[0]).toMatchObject({ unit: 'grams', amount: 150 });
    expect(basketTotals(grams)).toEqual(basketTotals(three));
    expect(setUnit(grams, egg.key, 'items')).toEqual(three);
  });

  it('never changes how much was picked when switching units or editing the food', () => {
    const big = { ...egg, key: 'big', grams: 1500 };
    expect(setUnit(setUnit(addFood([], big), 'big', 'grams'), 'big', 'items')[0].amount).toBe(1);
    const small = setAmount(setUnit(addFood([], egg), egg.key, 'grams'), egg.key, 20, 'grams');
    expect(setUnit(small, egg.key, 'items')[0].amount).toBe(0.4);
    const edited = replaceFood(small, { ...egg, grams: undefined, protein: 7 })[0];
    expect(edited).toMatchObject({ unit: 'items', amount: 0.4, food: { protein: 7 } });
  });

  it('ignores a wheel click that arrives after the unit changed', () => {
    const items = addFood([], egg);
    expect(setAmount(items, egg.key, 155, 'grams')).toEqual(items);
  });

  it('starts every common food on a valid wheel position', () => {
    for (const f of COMMON_FOODS) {
      const [item] = addFood([], f);
      const w = wheelFor(item);
      expect([f.ref, item.amount >= w.min && item.amount <= w.max]).toEqual([f.ref, true]);
      expect(gramsOf(item)).toBeCloseTo(f.grams, 1);
    }
  });

  it('stops at the most the wheel can show', () => {
    let items = addFood([], chicken);
    for (let i = 0; i < 20; i++) items = addFood(items, chicken);
    expect(items[0].amount).toBe(1000);
  });
});

it('reads labels per 100 g', () => {
  expect(perServing({ protein: 20, calories: 400, grams: 60, per100: true })).toEqual({ protein: 12, calories: 240, grams: 60 });
  expect(perServing({ protein: 20, calories: 400, grams: null, per100: true })).toEqual({ protein: 20, calories: 400, grams: 100 });
  expect(perServing({ protein: 20, calories: 400, grams: null, per100: false }).grams).toBeNull();
});

it('has an icon for every common food', () => {
  expect(COMMON_FOODS.filter((f) => foodIcon(f.name) === DEFAULT_ICON).map((f) => f.name)).toEqual([]);
  expect(['Peanut butter', 'Butter', 'Egg, fried', 'Sirloin steak, cooked', 'Corn flakes', 'Sweetcorn, cooked'].map(foodIcon)).toEqual(['🥜', '🧈', '🍳', '🥩', '🥣', '🌽']);
});
