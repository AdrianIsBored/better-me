import {
  checkKey,
  draftFrom,
  habitStreak,
  isOn,
  planReminders,
  scheduleFrom,
  withVersion,
  dayState,
  type Habit,
  type ReminderInput,
  type Schedule,
} from '../logic';

const everyThird: Schedule = { kind: 'everyN', n: 3, start: '2026-12-29' };

describe('schedules', () => {
  it('counts every-N nights across month and year ends', () => {
    const on = ['2026-12-29', '2027-01-01', '2027-01-04', '2027-01-31', '2027-02-03'];
    for (const d of on) expect(isOn(everyThird, d)).toBe(true);
    for (const d of ['2026-12-26', '2026-12-30', '2026-12-31', '2027-01-02', '2027-02-01']) {
      expect(isOn(everyThird, d)).toBe(false);
    }
  });

  it('switches phase on its start date, re-anchoring the count', () => {
    const s: Schedule = {
      kind: 'phases',
      phases: [
        { start: '2026-12-28', rule: { kind: 'everyN', n: 2 } },
        { start: '2027-01-02', rule: { kind: 'daily' } },
      ],
    };
    const days = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02', '2027-01-03'];
    expect(days.map((d) => isOn(s, d))).toEqual([false, true, false, true, true, true, true]);
  });

  it('keeps the old schedule for days before an edit', () => {
    const v = withVersion([{ from: '2026-12-01', schedule: everyThird }], '2026-12-30', { kind: 'daily' });
    expect(v.map((x) => x.from)).toEqual(['2026-12-01', '2026-12-30']);
    expect(withVersion(v, '2026-12-30', null)).toHaveLength(2);
  });

  it('gives no schedule until the form is complete, and round-trips', () => {
    const empty = draftFrom(null, '2026-12-30');
    expect(scheduleFrom(empty)).toBeNull();
    expect(scheduleFrom({ ...empty, choice: 'weekly' })).toBeNull();
    expect(scheduleFrom({ ...empty, choice: 'phases', phases: [] })).toBeNull();
    expect(scheduleFrom(draftFrom(everyThird, '2027-01-05'))).toEqual(everyThird);
  });
});

const habit: Habit = {
  id: 1,
  name: 'x',
  icon: 'drop',
  color: '#000000',
  slot: 'evening',
  rx: true,
  sort: 1,
  archived: false,
  versions: [{ from: '2026-12-23', schedule: { kind: 'everyN', n: 2, start: '2026-12-23' } }],
};
const ticks = (...dates: string[]) => new Set(dates.map((d) => checkKey(1, d, 'evening')));

describe('streaks', () => {
  it('skips off days and ignores an unfinished today', () => {
    const done = ticks('2026-12-25', '2026-12-27', '2026-12-28', '2026-12-29');
    // 28th is an off night: neither counted nor a miss. 31st is due and still open.
    expect(habitStreak(habit, '2026-12-31', done)).toBe(3);
    expect(dayState(habit, '2026-12-30', '2026-12-31', done)).toBe('off');
    expect(dayState(habit, '2026-12-23', '2026-12-31', done)).toBe('missed');
    expect(habitStreak(habit, '2027-01-01', done)).toBe(0);
  });
});

const input: ReminderInput = {
  window: { start: new Date(2026, 11, 30, 8), end: new Date(2026, 11, 30, 22, 30) },
  now: new Date(2026, 11, 30, 7),
  morningAfterMin: 20,
  eveningBeforeMin: 60,
  due: { morning: 2, evening: 3 },
  snoozeUntil: {},
  planned: {},
};
const plan = (patch: Partial<ReminderInput>) =>
  planReminders({ ...input, ...patch }).map((r) => `${r.slot} ${r.at.getHours()}:${r.at.getMinutes()}`);
const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);

describe('reminder planning', () => {
  it('plans one per slot and skips finished or past ones', () => {
    expect(plan({})).toEqual(['morning 8:20', 'evening 21:30']);
    expect(plan({ due: { morning: 0, evening: 1 } })).toEqual(['evening 21:30']);
    expect(plan({ now: at(9) })).toEqual(['evening 21:30']);
  });

  it('snoozes to the exact time, and keeps planned ones inside the day window', () => {
    expect(plan({ now: at(8, 25), snoozeUntil: { morning: at(8, 45).getTime() } })[0]).toBe('morning 8:45');
    expect(plan({ now: at(22, 20), snoozeUntil: { evening: at(22, 40).getTime() } })).toEqual(['evening 22:40']);
    expect(plan({ eveningBeforeMin: 9999 })[1]).toBe('evening 8:0');
    expect(plan({ morningAfterMin: 9999 })[0]).toBe('morning 22:30');
  });

  it('does not send the morning one again when the day starts later', () => {
    const later = { start: at(9), end: at(22, 30) };
    expect(plan({ window: later, now: at(9), planned: { morning: at(8, 20).getTime() } })).toEqual(['evening 21:30']);
  });
});
