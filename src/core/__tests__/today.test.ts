import { dayPhase } from '../schedule/dayPhase';
import { goalLevel, GRID_WEEKS, weekStart, yearGrid } from '../ui/yearGridLogic';

const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);

describe('year grid', () => {
  it('lays out a year of days Monday-first, ending today', () => {
    const { days, months } = yearGrid('2026-12-30', new Map([['2026-12-28', 4]]));
    expect(days.at(-1)).toEqual({ date: '2026-12-30', col: GRID_WEEKS - 1, row: 2, level: 0 });
    expect(days.at(-3)).toMatchObject({ date: '2026-12-28', row: 0, level: 4 });
    expect(new Set(days.map((d) => `${d.col}:${d.row}`)).size).toBe(days.length);
    expect(months.length).toBeGreaterThanOrEqual(11);
  });

  it('weeks start on Monday', () => {
    expect(weekStart('2026-12-30')).toBe('2026-12-28');
    expect(weekStart('2027-01-03')).toBe('2026-12-28'); // Sunday
  });

  it('is only full when every goal was met', () => {
    expect([goalLevel(0, 4), goalLevel(1, 4), goalLevel(3, 4), goalLevel(9, 10), goalLevel(4, 4), goalLevel(0, 0)]).toEqual([0, 1, 2, 3, 4, 0]);
  });
});

it('splits the day around waking and bedtime', () => {
  const window = { start: at(8), end: at(22, 30) };
  expect([at(0, 10), at(6), at(10, 59), at(11), at(19, 29), at(19, 30), at(23)].map((n) => dayPhase(window, n))).toEqual([
    'evening', 'morning', 'morning', 'day', 'day', 'evening', 'evening',
  ]);
});
