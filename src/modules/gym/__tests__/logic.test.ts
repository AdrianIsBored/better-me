import { bestSetIds, formatSets, reminderTime, sameTypes, sessionsText, setLevels, weekdaysText, wheelStep, withTraining, suggestWorkouts } from '../logic';

const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);
const window = { start: at(8), end: at(22, 30) };

describe('gym logic', () => {
  it('shades gym days by sets, lightest when marked by hand', () => {
    expect([...setLevels(new Map([['a', 20], ['b', 0], ['c', 5]])).values()]).toEqual([4, 1, 1]);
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

  it('writes equal sets short and lists different ones', () => {
    const set = { weight: 40, reps: 10 };
    expect(formatSets([set, set, set], false)).toBe('3 × 10 at 40 kg');
    expect(formatSets([set, { weight: 45, reps: 8 }], false)).toBe('40 kg × 10, 45 kg × 8');
    expect(formatSets([set], false)).toBe('40 kg × 10');
    expect(formatSets([{ weight: 0, reps: 12 }, { weight: 0, reps: 12 }], true)).toBe('2 × 12');
    expect(formatSets([{ weight: 5, reps: 8 }, { weight: 5, reps: 8 }], true)).toBe('2 × 8 at +5 kg');
  });

  it('names the week', () => {
    expect(weekdaysText([0, 1, 3])).toBe('Mon, Wed, Sun');
    expect(weekdaysText([])).toBe('None chosen');
    expect(weekdaysText([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(sessionsText(1, 3)).toBe('1 of 3 sessions this week');
    expect(sessionsText(0, 1)).toBe('0 of 1 session this week');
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

describe('suggested workouts', () => {
  const w = (...names: string[]) => names.map((name) => ({ name }));
  const starters = w('Push', 'Pull', 'Legs', 'Upper');
  const names = (own: { name: string }[], last: [string, string][] = []) =>
    suggestWorkouts(own, starters, new Map(last)).map((x) => x.name);

  it('take turns, the one done longest ago first', () => {
    expect(names([])).toEqual(['Push', 'Pull', 'Legs']);
    expect(names([], [['Push', '2026-12-28'], ['Pull', '2026-12-29']])).toEqual(['Legs', 'Push', 'Pull']);
  });

  it('put your own routines first, and starters only in the places left', () => {
    expect(names(w('Mine'), [['Mine', '2026-12-29']])).toEqual(['Mine', 'Push', 'Pull']);
    expect(names(w('Push'))).toEqual(['Push', 'Pull', 'Legs']);
    expect(names(w('A', 'B', 'C', 'D'), [['A', '2026-12-29']])).toEqual(['B', 'C', 'D']);
  });
});
