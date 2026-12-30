import {
  checkKey,
  dayText,
  dueChecks,
  editableChecks,
  habitLevels,
  statusText,
  draftFrom,
  habitStreak,
  isOn,
  planReminders,
  scheduleFrom,
  withVersion,
  dayState,
  type Habit,
  type ReminderInput,
  type Slot,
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

describe('follow-ups', () => {
  const follow = (patch: Partial<ReminderInput>) =>
    planReminders({ ...input, followUpMin: 20, ...patch })
      .filter((r) => r.followUp)
      .map((r) => `${r.slot} ${r.at.getHours()}:${r.at.getMinutes()}`);
  const evening = { morning: 0, evening: 1 };

  it('comes 20 minutes after each reminder, only when wanted and something is left', () => {
    expect(follow({})).toEqual(['morning 8:40', 'evening 21:50']);
    expect(follow({ followUpMin: undefined })).toEqual([]);
    expect(follow({ due: evening })).toEqual(['evening 21:50']);
  });

  it('survives re-plans after the reminder fired, even when the day start moves', () => {
    const planned = { morning: at(8, 20).getTime() };
    expect(follow({ now: at(8, 20), planned })[0]).toBe('morning 8:40');
    expect(follow({ now: at(8, 30), planned, window: { start: at(8, 30), end: at(22, 30) } })[0]).toBe('morning 8:40');
    expect(follow({ now: at(8, 40), planned })).toEqual(['evening 21:50']);
  });

  it('needs a reminder that was really sent', () => {
    expect(follow({ now: at(8, 30) })).toEqual(['evening 21:50']);
    // Planned for later, then moved into the past by a settings change: nothing was sent.
    expect(follow({ now: at(21), eveningBeforeMin: 120, planned: { evening: at(21, 30).getTime() } })).toEqual([]);
  });

  it('moves with a snooze, but never comes twice', () => {
    const snoozeUntil = { morning: at(8, 45).getTime() };
    expect(follow({ now: at(8, 25), snoozeUntil, planned: { morning: at(8, 20).getTime() }, followedUp: { morning: at(8, 40).getTime() } })[0]).toBe('morning 9:5');
    expect(follow({ now: at(8, 50), snoozeUntil, planned: snoozeUntil })[0]).toBe('morning 9:5');
    const again = { now: at(8, 42), snoozeUntil: { morning: at(9, 2).getTime() }, followedUp: { morning: at(8, 40).getTime() } };
    expect(follow(again)).toEqual(['evening 21:50']);
  });

  it('is dropped after the day ends or in quiet hours', () => {
    expect(follow({ due: evening, eveningBeforeMin: 20 })).toEqual(['evening 22:30']);
    expect(follow({ due: evening, eveningBeforeMin: 10 })).toEqual([]);
    expect(follow({ due: evening, quiet: { start: '21:45', end: '07:00' } })).toEqual([]);
    expect(follow({ due: evening, now: at(22, 5), snoozeUntil: { evening: at(22, 25).getTime() } })).toEqual([]);
  });

  it('crosses midnight with a late evening', () => {
    const late = {
      due: evening,
      window: { start: at(8), end: at(25) },
      eveningBeforeMin: 70,
      quiet: { start: '02:00', end: '07:00' },
    };
    expect(follow({ ...late, now: at(20) })).toEqual(['evening 0:10']);
    expect(follow({ ...late, now: at(24, 1), planned: { evening: at(23, 50).getTime() } })).toEqual(['evening 0:10']);
    expect(follow({ ...late, now: at(24, 11), planned: { evening: at(23, 50).getTime() } })).toEqual([]);
  });
});

describe('today', () => {
  const daily = (id: number, name: string, slot: Habit['slot'], rx = false): Habit => ({
    ...habit, id, name, slot, rx, sort: id, versions: [{ from: '2026-12-01', schedule: { kind: 'daily' } }],
  });
  const habits = [daily(1, 'Brush', 'both'), daily(2, 'Wash', 'both'), daily(3, 'Cream', 'evening', true)];
  const day = '2026-12-30';
  const checks = (...done: [number, Slot][]) => dueChecks(habits, day, new Set(done.map(([id, s]) => checkKey(id, day, s))));

  it('says what is left now, or else how the day stands', () => {
    expect(statusText(checks(), 'morning')).toBe('Morning: 2 left');
    expect(statusText(checks([1, 'morning'], [2, 'morning']), 'morning')).toBe('2 of 5 done');
    expect(statusText(checks([1, 'morning']), null)).toBe('1 of 5 done');
    expect(statusText(checks().map((c) => ({ ...c, done: true })), 'evening')).toBe('All done');
    expect(statusText([], 'morning')).toBe('Nothing to check off today');
  });
});

describe('history', () => {
  it('shades by checks done and calls days off what they are', () => {
    const both: Habit = { ...habit, slot: 'both' };
    const today = '2026-12-31';
    const done = new Set([checkKey(1, '2026-12-25', 'morning'), checkKey(1, '2026-12-27', 'morning'), checkKey(1, '2026-12-27', 'evening')]);
    expect([...habitLevels(both, '2026-12-20', today, done)]).toEqual([['2026-12-25', 2], ['2026-12-27', 4]]);
    const text = (d: string) => dayText(both, d, today, done);
    expect(['22', '23', '24', '25', '27', '31'].map((d) => text(`2026-12-${d}`))).toEqual([
      'not started yet', 'not ticked', 'day off', '1 of 2 done', 'done', 'still to do',
    ]);
  });

  it('offers no ticks on a day off, only the removal of stray ones', () => {
    expect(editableChecks(habit, '2026-12-24', ticks())).toEqual([]);
    expect(editableChecks(habit, '2026-12-24', ticks('2026-12-24'))).toEqual([{ slot: 'evening', done: true }]);
    expect(editableChecks(habit, '2026-12-25', ticks())).toEqual([{ slot: 'evening', done: false }]);
  });
});
