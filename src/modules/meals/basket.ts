/** The foods picked in the menu but not logged yet. Pure, unit-tested. */
import { formatServings, LIMITS, type FoodOption } from './logic';

export type Unit = 'items' | 'grams';

export interface BasketItem {
  food: FoodOption;
  unit: Unit;
  /** Servings, or grams. */
  amount: number;
}

/** "100 g cooked" is weighed; "1 large egg" and "170 g pot" are counted. */
const WEIGHED = /^\d+ g( (cooked|raw|dry|drained|prepared|grated))?$/;

/** "cooked", "raw"… for foods whose weight depends on it. */
export const weighedAs = (f: FoodOption): string | undefined => WEIGHED.exec(f.serving ?? '')?.[2];

export const defaultUnit = (f: FoodOption): Unit => (f.grams && WEIGHED.test(f.serving ?? '') ? 'grams' : 'items');

const round = (n: number) => Math.round(n * 100) / 100;

export const servingsOf = (i: BasketItem): number =>
  i.unit === 'grams' && i.food.grams ? i.amount / i.food.grams : i.amount;

export const gramsOf = (i: BasketItem): number | null => (i.food.grams ? round(servingsOf(i) * i.food.grams) : null);

/** Range and click size of the amount wheel. */
export function wheelFor(i: BasketItem): { min: number; max: number; step: number } {
  if (i.unit === 'items') return { min: i.food.step, max: LIMITS.servings, step: i.food.step };
  const grams = i.food.grams!;
  const step = grams < 30 ? 1 : 5;
  // Kept to whole clicks, and never more than the servings limit.
  return { min: step, max: Math.floor(Math.min(Math.max(1000, grams * 3), grams * LIMITS.servings) / step) * step, step };
}

const clampTo = (i: BasketItem): BasketItem => {
  const { min, max } = wheelFor(i);
  return { ...i, amount: Math.min(max, Math.max(min, i.amount)) };
};

/** Tapping a food adds it, and tapping again adds one more serving. */
export function addFood(items: readonly BasketItem[], food: FoodOption): BasketItem[] {
  const unit = defaultUnit(food);
  if (!items.some((i) => i.food.key === food.key)) {
    return [...items, clampTo({ food, unit, amount: unit === 'grams' ? food.grams! : 1 })];
  }
  // The picked food's own weight: a repeated meal can differ from the food as it is now.
  return items.map((i) =>
    i.food.key === food.key ? clampTo({ ...i, amount: round(i.amount + (i.unit === 'grams' ? i.food.grams! : 1)) }) : i,
  );
}

/** Adds the foods of an earlier meal, leaving anything already picked as it is. */
export const addMissing = (items: readonly BasketItem[], more: readonly BasketItem[]): BasketItem[] => [
  ...items,
  ...more.filter((m) => !items.some((i) => i.food.key === m.food.key)),
];

/** `unit` is the one the amount was chosen in; a late wheel click after switching units is ignored. */
export const setAmount = (items: readonly BasketItem[], key: string, amount: number, unit: Unit): BasketItem[] =>
  items.map((i) => (i.food.key === key && i.unit === unit ? { ...i, amount } : i));

/** New values for a picked food, keeping how much of it was picked. */
export const replaceFood = (items: readonly BasketItem[], food: FoodOption): BasketItem[] =>
  items.map((i) => {
    if (i.food.key !== food.key) return i;
    return i.unit === 'grams' && !food.grams ? { food, unit: 'items', amount: round(servingsOf(i)) } : { ...i, food };
  });

export const removeFood = (items: readonly BasketItem[], key: string): BasketItem[] =>
  items.filter((i) => i.food.key !== key);

/** Same quantity in the other unit, even where the wheel has no click for it. */
export function setUnit(items: readonly BasketItem[], key: string, unit: Unit): BasketItem[] {
  return items.map((i) => {
    if (i.food.key !== key || i.unit === unit || !i.food.grams) return i;
    return { ...i, unit, amount: unit === 'grams' ? round(i.amount * i.food.grams) : round(i.amount / i.food.grams) };
  });
}

export function basketTotals(items: readonly BasketItem[]) {
  const sum = (of: (f: FoodOption) => number) => Math.round(items.reduce((n, i) => n + of(i.food) * servingsOf(i), 0));
  return { protein: sum((f) => f.protein), calories: sum((f) => f.calories) };
}

export const amountText = (i: BasketItem): string =>
  i.unit === 'grams' ? `${formatServings(i.amount)} g` : `${formatServings(i.amount)} ×`;
