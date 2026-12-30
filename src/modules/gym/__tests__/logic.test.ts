import { bestSetIds, GRID_WEEKS, gymGrid, reminderTime, sameTypes, weekStart, wheelStep, withTraining } from '../logic';

const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);
const window = { start: at(8), end: at(22, 30) };

describe('gym logic', () => {
  it('lays out a year of days Monday-first, ending today', () => {
    const { days, months } = gymGrid('2026-12-30', new Map([['2026-12-28', 20], ['2026-12-29', 0], ['2026-12-30', 5]]));
    expect(days.at(-1)).toEqual({ date: '2026-12-30', col: GRID_WEEKS - 1, row: 2, level: 1 });
    expect(days.at(-3)).toMatchObject({ date: '2026-12-28', row: 0, level: 4 });
    expect(days.at(-2)?.level).toBe(1); // marked by hand, no sets
    expect(days[0]).toMatchObject({ col: 0, row: 0, level: 0 });
    expect(new Set(days.map((d) => `${d.col}:${d.row}`)).size).toBe(days.length);
    expect(months.length).toBeGreaterThanOrEqual(11);
  });

  it('weeks start on Monday', () => {
    expect(weekStart('2026-12-30')).toBe('2026-12-28');
    expect(weekStart('2027-01-03')).toBe('2026-12-28'); // Sunday
  });

  it('switching the gym flag keeps other day types', () => {
    expect(withTraining(['travel'], true)).toEqual(['travel', 'training']);
    expect(withTraining(['training', 'travel'], false)).toEqual(['travel']);
    expect(sameTypes(['a', 'b'], ['b', 'a'])).toBe(true);
  });

  it('marks heavier weight or more reps, but not the first set or a tie', () => {
    const sets = [
      { id: 1, weight: 60, reps: 8 },
      { id: 2, weight: 60, reps: 8 },
      { id: 3, weight: 60, reps: 9 },
      { id: 4, weight: 62.5, reps: 3 },
      { id: 5, weight: 60, reps: 12 },
    ];
    expect([...bestSetIds(sets)]).toEqual([3, 4]);
  });

  it('keeps off-step weights selectable', () => {
    expect(wheelStep(22.5, 2.5)).toBe(2.5);
    expect(wheelStep(21, 2.5)).toBe(0.5);
  });

  it('keeps the reminder inside the day window', () => {
    const base = { window, now: at(7), afterMin: 480, snoozedUntil: null };
    expect(reminderTime(base)).toEqual(at(16));
    expect(reminderTime({ ...base, afterMin: 1080 })).toEqual(at(22));
    expect(reminderTime({ ...base, now: at(17) })).toBeNull();
    expect(reminderTime({ ...base, now: at(17), snoozedUntil: at(17, 30) })).toEqual(at(17, 30));
    expect(reminderTime({ ...base, snoozedUntil: at(23) })).toBeNull();
  });
});
