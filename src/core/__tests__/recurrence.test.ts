import { computeDayWindow } from '../schedule/dayWindow';
import { nextOccurrences, occursOn } from '../schedule/recurrence';
import { addDays, daysBetween, formatClock } from '../time';

// 2026-12-21 is a Monday.
describe('recurrence rules', () => {
  it('daily, with start/end/except', () => {
    const r = { freq: 'daily' as const, start: '2026-12-21', end: '2026-12-24', except: ['2026-12-23'] };
    expect(occursOn(r, '2026-12-20')).toBe(false);
    expect(occursOn(r, '2026-12-21')).toBe(true);
    expect(occursOn(r, '2026-12-23')).toBe(false);
    expect(occursOn(r, '2026-12-24')).toBe(true);
    expect(occursOn(r, '2026-12-25')).toBe(false);
  });

  it('weekly on Mon/Wed/Fri', () => {
    const r = { freq: 'weekly' as const, byWeekday: [1, 3, 5] };
    expect(nextOccurrences(r, '2026-12-21', 4)).toEqual(['2026-12-21', '2026-12-23', '2026-12-25', '2026-12-28']);
  });

  it('every other week', () => {
    const r = { freq: 'weekly' as const, byWeekday: [1], interval: 2, start: '2026-12-21' };
    expect(nextOccurrences(r, '2026-12-21', 3)).toEqual(['2026-12-21', '2027-01-04', '2027-01-18']);
  });

  it('every N days (e.g. 3-day split) across a year boundary', () => {
    const r = { freq: 'everyNDays' as const, interval: 3, start: '2026-12-30' };
    expect(nextOccurrences(r, '2026-12-28', 3)).toEqual(['2026-12-30', '2027-01-02', '2027-01-05']);
  });

  it('specific dates', () => {
    const r = { freq: 'dates' as const, dates: ['2026-12-25'] };
    expect(occursOn(r, '2026-12-25')).toBe(true);
    expect(occursOn(r, '2026-12-26')).toBe(false);
  });

  it('date math survives DST changes', () => {
    // Spring-forward / fall-back weekends in many time zones.
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(daysBetween('2027-10-30', '2027-11-02')).toBe(3);
  });
});

describe('day window', () => {
  it('uses default wake time and bedtime when "I\'m up" not tapped', () => {
    const w = computeDayWindow({ dateKey: '2026-12-21', wokeAt: null, defaultWake: '08:00', bedtime: '22:30' });
    expect(w.source).toBe('default');
    expect(formatClock(w.start)).toBe('08:00');
    expect(formatClock(w.end)).toBe('22:30');
  });

  it('starts at the tapped time', () => {
    const woke = new Date(2026, 11, 21, 6, 45).getTime();
    const w = computeDayWindow({ dateKey: '2026-12-21', wokeAt: woke, defaultWake: '08:00', bedtime: '22:30' });
    expect(w.source).toBe('tapped');
    expect(formatClock(w.start)).toBe('06:45');
  });

  it('ignores a tap from another day', () => {
    const woke = new Date(2026, 11, 20, 6, 45).getTime();
    const w = computeDayWindow({ dateKey: '2026-12-21', wokeAt: woke, defaultWake: '08:00', bedtime: '22:30' });
    expect(w.source).toBe('default');
  });

  it('handles bedtime after midnight', () => {
    const w = computeDayWindow({ dateKey: '2026-12-21', wokeAt: null, defaultWake: '09:00', bedtime: '00:30' });
    expect(w.end.getDate()).toBe(22);
    expect(formatClock(w.end)).toBe('00:30');
  });

  it('gives at least 4 hours if you get up very late', () => {
    const woke = new Date(2026, 11, 21, 21, 0).getTime();
    const w = computeDayWindow({ dateKey: '2026-12-21', wokeAt: woke, defaultWake: '08:00', bedtime: '22:30' });
    expect(w.end.getTime() - w.start.getTime()).toBe(4 * 3_600_000);
  });
});
