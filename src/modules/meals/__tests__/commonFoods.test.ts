import { COMMON_FOODS, commonFood, FOOD_CATEGORIES, SUGGESTED_IDS } from '../commonFoods';
import { formatServings, recentAndFrequent, searchOptions } from '../logic';

describe('common foods', () => {
  it('has unique ids, names and USDA sources', () => {
    expect(COMMON_FOODS.length).toBeGreaterThanOrEqual(80);
    for (const field of ['ref', 'name', 'fdcId'] as const) {
      expect(new Set(COMMON_FOODS.map((f) => f[field])).size).toBe(COMMON_FOODS.length);
    }
  });

  it('has calories that can hold the protein (4 kcal per g, allowing for rounding)', () => {
    for (const f of COMMON_FOODS) {
      expect([f.ref, f.calories + 2 >= f.protein * 4]).toEqual([f.ref, true]);
    }
  });

  it('has servings the wheel can reach, and suggestions that exist', () => {
    for (const f of COMMON_FOODS) {
      expect([0.25, 0.5, 1]).toContain(f.step);
      expect(FOOD_CATEGORIES).toContain(f.category);
      expect(f.serving).toBeTruthy();
    }
    expect(SUGGESTED_IDS.every((id) => commonFood(id))).toBe(true);
    expect(commonFood('egg')).toMatchObject({ protein: 6.3, calories: 72, serving: '1 large egg' });
  });
});

describe('finding foods', () => {
  const mine = { key: 'saved:1', ref: 1, name: 'My omelette', keywords: '', step: 0.5, protein: 20, calories: 300, favourite: false };
  const foods = [mine, ...COMMON_FOODS];

  it('searches saved and common foods together, by every word', () => {
    expect(searchOptions(foods, 'omelette').map((f) => f.ref)).toEqual([1, 'egg-scrambled']);
    expect(searchOptions(foods, 'raw chicken').map((f) => f.ref)).toEqual(['chicken-breast-raw']);
    expect(searchOptions(foods, '  ')).toEqual([]);
    expect(searchOptions(COMMON_FOODS, 'egg').every((f) => f.name.startsWith('Egg'))).toBe(true);
    expect(searchOptions(COMMON_FOODS, 'fish').map((f) => f.ref)).not.toContain('chicken-breast');
    expect(searchOptions(COMMON_FOODS, 'fruit').map((f) => f.ref)).toContain('banana');
  });

  it('lists recent foods first, then frequent ones, skipping unknown names', () => {
    const history = [
      { name: 'Egg', count: 9, last: 1 },
      { name: 'Banana', count: 1, last: 5 },
      { name: 'Quick add', count: 20, last: 9 },
      { name: 'My omelette', count: 2, last: 4 },
      { name: 'Tofu, firm', count: 3, last: 2 },
    ];
    expect(recentAndFrequent(history, foods, 2).map((f) => f.ref)).toEqual(['banana', 1, 'egg', 'tofu']);
  });

  it('keeps quarter servings', () => {
    expect(formatServings(1.25)).toBe('1.25');
    expect(formatServings(2)).toBe('2');
  });
});
