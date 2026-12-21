import { computeStreak, overallMetDays } from '../streaks';

describe('streaks', () => {
  const today = '2026-12-21';

  it('counts consecutive days ending today', () => {
    expect(computeStreak(['2026-12-19', '2026-12-20', '2026-12-21'], today)).toEqual({ current: 3, best: 3, todayMet: true });
  });

  it("keeps yesterday's streak alive while today isn't done yet", () => {
    expect(computeStreak(['2026-12-19', '2026-12-20'], today)).toMatchObject({ current: 2, todayMet: false });
  });

  it('breaks after a missed day', () => {
    expect(computeStreak(['2026-12-18', '2026-12-19'], today).current).toBe(0);
  });

  it('remembers the best run', () => {
    const s = computeStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-20', '2026-12-21'], today);
    expect(s).toEqual({ current: 2, best: 4, todayMet: true });
  });

  it('skip days bridge a streak without counting', () => {
    const s = computeStreak(['2026-12-18', '2026-12-20', '2026-12-21'], today, ['2026-12-19']);
    expect(s.current).toBe(3);
    expect(s.best).toBe(3);
  });

  it('ignores future dates and duplicates', () => {
    expect(computeStreak(['2026-12-21', '2026-12-21', '2026-12-22'], today)).toMatchObject({ current: 1, best: 1 });
  });

  it('overall: a day counts only when every tracked module met its goal', () => {
    const rows = [
      { date: '2026-12-20', module_id: 'water', met: 1 },
      { date: '2026-12-20', module_id: 'meals', met: 0 },
      { date: '2026-12-21', module_id: 'water', met: 1 },
      { date: '2026-12-21', module_id: 'meals', met: 1 },
      { date: '2026-12-19', module_id: 'water', met: 1 }, // meals not tracked yet that day
      { date: '2026-12-19', module_id: 'disabled', met: 0 },
    ];
    expect(overallMetDays(rows, ['water', 'meals']).sort()).toEqual(['2026-12-19', '2026-12-21']);
  });
});
