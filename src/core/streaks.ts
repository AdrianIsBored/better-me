import { addDays, daysBetween, type DateKey } from './time';

export interface Streak {
  /** Consecutive met days ending today, or ending yesterday if today isn't met yet. */
  current: number;
  best: number;
  /** True when today is already met. */
  todayMet: boolean;
}

/**
 * @param metDays  days on which the goal was met (any order, duplicates ok)
 * @param today    today's date key
 * @param skipDays days that don't break a streak (e.g. a future "sick day" mode)
 */
export function computeStreak(metDays: Iterable<DateKey>, today: DateKey, skipDays: Iterable<DateKey> = []): Streak {
  const met = new Set([...metDays].filter((d) => daysBetween(d, today) >= 0));
  const skip = new Set(skipDays);
  const todayMet = met.has(today);

  let current = 0;
  let day = todayMet ? today : addDays(today, -1);
  while (met.has(day) || skip.has(day)) {
    if (met.has(day)) current++;
    day = addDays(day, -1);
  }

  let best = 0;
  let run = 0;
  let prev: DateKey | null = null;
  for (const d of [...met].sort()) {
    if (prev !== null) {
      // Bridge over skip days between prev and d.
      let bridged = true;
      for (let k = addDays(prev, 1); daysBetween(k, d) > 0; k = addDays(k, 1)) {
        if (!skip.has(k)) {
          bridged = false;
          break;
        }
      }
      run = bridged ? run + 1 : 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current), todayMet };
}

/**
 * Days on which every tracked module met its goal. Modules not tracked on a
 * day (no row) are ignored, so enabling a new module doesn't break history.
 */
export function overallMetDays(rows: { date: DateKey; module_id: string; met: number }[], moduleIds: string[]): DateKey[] {
  const byDay = new Map<DateKey, { total: number; met: number }>();
  for (const r of rows) {
    if (!moduleIds.includes(r.module_id)) continue;
    const e = byDay.get(r.date) ?? { total: 0, met: 0 };
    e.total++;
    if (r.met) e.met++;
    byDay.set(r.date, e);
  }
  return [...byDay].filter(([, e]) => e.total > 0 && e.met === e.total).map(([d]) => d);
}
