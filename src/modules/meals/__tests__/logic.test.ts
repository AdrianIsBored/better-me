import { computeDayWindow } from '@/core/schedule/dayWindow';
import { formatClock } from '@/core/time';

import { defaultSlot, dueMeal, parseAmount, planMealReminders, proteinTarget, shortProgress, type MealSlot, type PlanArgs } from '../logic';

const day = '2026-12-30';
const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);
const windowFor = (wokeAt: Date | null) =>
  computeDayWindow({ dateKey: day, wokeAt: wokeAt?.getTime() ?? null, defaultWake: '08:00', bedtime: '22:30' });
const offsets = { breakfast: 60, lunch: 300, dinner: 600 };

const base: PlanArgs = {
  window: windowFor(null),
  now: at(7),
  offsets,
  logged: new Set(),
  lastLogAt: null,
  remainingProtein: 85,
  followUpMin: null,
  eveningCheck: true,
  snooze: null,
};
const plan = (a: Partial<PlanArgs> = {}) =>
  planMealReminders({ ...base, ...a }).map((r) => `${r.kind}:${r.topic}@${formatClock(r.at)}`);

describe('protein target', () => {
  const args = { mode: 'auto' as const, weightKg: 53, gPerKg: 1.6, manualG: 100, dayTypes: [], extraOnTrainingG: 10 };

  it('53 kg × 1.6 g/kg is 85 g; manual and training extra apply', () => {
    expect(proteinTarget(args)).toBe(85);
    expect(proteinTarget({ ...args, mode: 'manual' })).toBe(100);
    expect(proteinTarget({ ...args, dayTypes: ['training'] })).toBe(95);
  });

  it('short summary starts with the current number', () => {
    expect(shortProgress(42, 85)).toBe('42 / 85 g');
  });
});

describe('default meal slot', () => {
  const slot = (now: Date, logged: Parameters<typeof defaultSlot>[0]['logged'] = []) =>
    defaultSlot({ now, dayStart: at(8), offsets, logged });

  it('follows the time since the day started', () => {
    expect(slot(at(7))).toBe('breakfast');
    expect(slot(at(9))).toBe('breakfast');
    expect(slot(at(13))).toBe('lunch');
    expect(slot(at(18))).toBe('dinner');
    expect(slot(at(21, 30))).toBe('dinner');
  });

  it('keeps one sitting together, then calls it a snack', () => {
    const logged = [{ meal: 'lunch' as const, ts: at(13).getTime() }];
    expect(slot(at(13, 10), logged)).toBe('lunch');
    expect(slot(at(15), logged)).toBe('snack');
    expect(slot(at(22), [{ meal: 'dinner', ts: at(18).getTime() }])).toBe('snack');
  });
});

describe('meal suggestion', () => {
  const due = (now: Date, logged: MealSlot[] = [], window = windowFor(null)) =>
    dueMeal({ window, now, offsets, logged: new Set(logged) });

  it('is the planned meal, for 3 hours', () => {
    expect(due(at(8, 59))).toBeNull();
    expect(due(at(9))).toBe('breakfast');
    expect(due(at(12))).toBeNull();
    expect(due(at(13))).toBe('lunch');
    expect(due(at(15, 59))).toBe('lunch');
    expect(due(at(16))).toBeNull();
    expect(due(at(18), ['breakfast', 'lunch'])).toBe('dinner');
  });

  it('goes away once that meal or a later one is logged, but not for a snack', () => {
    expect(due(at(13, 30), ['lunch'])).toBeNull();
    expect(due(at(11, 30), ['lunch'])).toBeNull();
    expect(due(at(13, 30), ['breakfast', 'snack'])).toBe('lunch');
  });

  it('follows a late wake and stops when the day is over', () => {
    const late = windowFor(at(12));
    expect(due(at(13), [], late)).toBe('breakfast');
    expect(due(at(22, 10), [], late)).toBe('dinner');
    expect(due(late.end, [], late)).toBeNull();
  });
});

describe('meal reminders', () => {
  it('three meals and an evening check from the default wake time', () => {
    expect(plan()).toEqual(['meal:breakfast@09:00', 'meal:lunch@13:00', 'meal:dinner@18:00', 'evening:evening@20:30']);
  });

  it('skips logged meals and the evening check once protein is met', () => {
    expect(plan({ logged: new Set(['lunch']), remainingProtein: 0 })).toEqual(['meal:breakfast@09:00', 'meal:dinner@18:00']);
  });

  it('follows up once unless something was logged since', () => {
    expect(plan({ now: at(9, 5), followUpMin: 20 })).toContain('followup:breakfast@09:20');
    expect(plan({ now: at(9, 15), followUpMin: 20, lastLogAt: at(9, 10) })).not.toContain('followup:breakfast@09:20');
  });

  it('snooze silences until it ends, then nudges if still needed', () => {
    const snooze = { until: at(9, 25), topic: 'breakfast' as const };
    const out = plan({ now: at(9, 5), followUpMin: 20, snooze });
    expect(out).toContain('snooze:breakfast@09:25');
    expect(out).not.toContain('followup:breakfast@09:20');
    expect(plan({ now: at(9, 5), snooze, logged: new Set(['breakfast']) })).not.toContain('snooze:breakfast@09:25');
    expect(plan({ now: at(9, 30), snooze })).not.toContain('snooze:breakfast@09:25');
  });

  it('a late wake moves meals and drops those past the window', () => {
    expect(plan({ window: windowFor(at(12)) })).toEqual([
      'meal:breakfast@13:00',
      'meal:lunch@17:00',
      'meal:dinner@22:00',
      'evening:evening@20:30',
    ].sort((a, b) => a.split('@')[1].localeCompare(b.split('@')[1])));
    // Up at 20:00: the window is the 4 h minimum, ending at midnight.
    expect(plan({ window: windowFor(at(20)), now: at(20) })).toEqual(['meal:breakfast@21:00', 'evening:evening@22:00']);
  });

  it('window edges: inclusive at the end, nothing past it or in the past', () => {
    const offsetsAtEdge = { breakfast: 0, lunch: 870, dinner: 871 };
    expect(plan({ offsets: offsetsAtEdge, eveningCheck: false })).toEqual(['meal:breakfast@08:00', 'meal:lunch@22:30']);
    expect(plan({ offsets: offsetsAtEdge, followUpMin: 20, now: at(22, 30), eveningCheck: false })).toEqual([]);
    const snooze = { until: at(22, 40), topic: 'evening' as const };
    expect(plan({ now: at(22, 20), snooze })).toEqual([]);
  });
});

describe('typed numbers', () => {
  it('accepts decimal commas and rejects junk', () => {
    expect(parseAmount('12,5', 500)).toBe(12.5);
    expect(parseAmount(' 7 ', 500)).toBe(7);
    for (const bad of ['', '-3', 'abc', '1.2.3', '1e3', '600']) expect(parseAmount(bad, 500)).toBeNull();
  });
});
