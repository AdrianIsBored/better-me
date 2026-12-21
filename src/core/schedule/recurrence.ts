import { addDays, daysBetween, weekday, type DateKey } from '../time';

/**
 * Recurrence rules for day types and time blocks. Deliberately small and
 * JSON-serialisable; extend with new `freq` values rather than changing old ones.
 */
export type RecurrenceRule = (
  | { freq: 'daily' }
  /** byWeekday: 0 = Sunday … 6 = Saturday. interval 2 = every other week, counted from `start`. */
  | { freq: 'weekly'; byWeekday: number[]; interval?: number }
  /** Every N days counted from `start` (e.g. 3-day gym split). */
  | { freq: 'everyNDays'; interval: number }
  | { freq: 'dates'; dates: DateKey[] }
) & {
  /** First day the rule applies (inclusive). Required for interval-based rules. */
  start?: DateKey;
  /** Last day the rule applies (inclusive). */
  end?: DateKey;
  /** Days skipped even if the rule matches. */
  except?: DateKey[];
};

export function occursOn(rule: RecurrenceRule, day: DateKey): boolean {
  if (rule.start && daysBetween(rule.start, day) < 0) return false;
  if (rule.end && daysBetween(day, rule.end) < 0) return false;
  if (rule.except?.includes(day)) return false;

  switch (rule.freq) {
    case 'daily':
      return true;
    case 'weekly': {
      if (!rule.byWeekday.includes(weekday(day))) return false;
      const interval = rule.interval ?? 1;
      if (interval <= 1) return true;
      if (!rule.start) throw new Error('weekly rule with interval > 1 needs a start date');
      // Week index relative to the week (Sunday-based) containing `start`.
      const startWeekSunday = addDays(rule.start, -weekday(rule.start));
      const weeks = Math.floor(daysBetween(startWeekSunday, day) / 7);
      return weeks % interval === 0;
    }
    case 'everyNDays': {
      if (!rule.start) throw new Error('everyNDays rule needs a start date');
      if (rule.interval < 1) return false;
      return daysBetween(rule.start, day) % rule.interval === 0;
    }
    case 'dates':
      return rule.dates.includes(day);
  }
}

/** The next `count` days (from `from`, inclusive) on which the rule occurs, scanning at most `maxDays`. */
export function nextOccurrences(rule: RecurrenceRule, from: DateKey, count: number, maxDays = 730): DateKey[] {
  const out: DateKey[] = [];
  for (let i = 0; i < maxDays && out.length < count; i++) {
    const d = addDays(from, i);
    if (occursOn(rule, d)) out.push(d);
  }
  return out;
}
