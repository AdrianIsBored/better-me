import { computeDayWindow } from '@/core/schedule/dayWindow';
import { formatClock } from '@/core/time';

import { computeTarget, expectedBy, intervalFor, planWaterSlots } from '../logic';

const window = computeDayWindow({ dateKey: '2026-12-21', wokeAt: null, defaultWake: '08:00', bedtime: '22:30' });
const at = (h: number, m = 0) => new Date(2026, 11, 21, h, m);

describe('water target', () => {
  it('53 kg × 35 ml ≈ 1,850 ml, plus extra on training days', () => {
    const base = { mode: 'auto' as const, weightKg: 53, mlPerKg: 35, manualMl: 2000, extraOnTrainingMl: 500 };
    expect(computeTarget({ ...base, dayTypes: [] })).toBe(1850);
    expect(computeTarget({ ...base, dayTypes: ['training'] })).toBe(2350);
    expect(computeTarget({ ...base, mode: 'manual', dayTypes: [] })).toBe(2000);
  });

  it('interval follows reminder style unless overridden', () => {
    expect(intervalFor('auto', 'persistent')).toBe(60);
    expect(intervalFor('auto', 'gentle')).toBe(150);
    expect(intervalFor('120', 'persistent')).toBe(120);
  });

  it('pace: nothing at wake-up, everything 1h before bed', () => {
    expect(expectedBy(window, 1850, at(8))).toBe(0);
    expect(expectedBy(window, 1850, at(21, 30))).toBe(1850);
    expect(expectedBy(window, 1850, at(23))).toBe(1850);
  });
});

describe('water reminder slots', () => {
  const base = {
    window,
    target: 1850,
    intake: 0,
    lastLogAt: null,
    intervalMin: 60,
    followUpMin: null,
    snoozeUntil: null,
  };

  it('hourly from 30 min after waking until 30 min before bed', () => {
    const slots = planWaterSlots({ ...base, now: at(7) });
    // First nudge is a "morning glass" 30 min after waking.
    expect(slots[0] && formatClock(slots[0].at)).toBe('08:30');
    expect(slots).toHaveLength(14);
    expect(formatClock(slots[slots.length - 1].at)).toBe('21:30');
    expect(slots.every((s) => s.kind === 'reminder')).toBe(true);
  });

  it('skips reminders you are already on pace for', () => {
    const slots = planWaterSlots({ ...base, now: at(12), intake: 1200 });
    // 1200 ml covers expected intake until roughly 16:00.
    expect(slots[0].at.getHours()).toBeGreaterThanOrEqual(16);
  });

  it('no reminders once the goal is reached', () => {
    expect(planWaterSlots({ ...base, now: at(12), intake: 1850 })).toEqual([]);
  });

  it('follow-up 20 min after a reminder only if nothing was logged since', () => {
    const noLog = planWaterSlots({ ...base, now: at(10, 35), followUpMin: 20 });
    expect(noLog.some((s) => s.kind === 'followup' && formatClock(s.at) === '10:50')).toBe(true);

    const logged = planWaterSlots({ ...base, now: at(10, 35), followUpMin: 20, lastLogAt: at(10, 32) });
    expect(logged.some((s) => s.kind === 'followup' && formatClock(s.at) === '10:50')).toBe(false);
  });

  it('snooze silences reminders until it ends, then nudges once', () => {
    const slots = planWaterSlots({ ...base, now: at(10, 35), snoozeUntil: at(11, 55), followUpMin: 20 });
    const times = slots.map((s) => `${s.kind}@${formatClock(s.at)}`);
    expect(times).not.toContain('reminder@11:30');
    expect(times).not.toContain('followup@10:50');
    expect(times).toContain('snooze@11:55');
    expect(times).toContain('reminder@12:30');
  });
});
