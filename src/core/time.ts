/**
 * Date/time helpers. All "date keys" are local calendar days as 'YYYY-MM-DD'.
 * Times of day are 'HH:MM' strings (24h).
 */

export type DateKey = string;
export type TimeOfDay = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight of the given date key. */
export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Whole days from a to b (b - a), DST-safe. */
export function daysBetween(a: DateKey, b: DateKey): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(key: DateKey): number {
  return fromDateKey(key).getDay();
}

export function isValidTime(t: string): t is TimeOfDay {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function parseTime(t: TimeOfDay): number {
  if (!isValidTime(t)) throw new Error(`Invalid time "${t}" (expected HH:MM)`);
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutes(mins: number): TimeOfDay {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** The Date for a time of day on a date key. Minutes ≥ 1440 roll into the next day. */
export function atTime(key: DateKey, minutesOfDay: number): Date {
  const d = fromDateKey(key);
  d.setMinutes(minutesOfDay);
  return d;
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function formatClock(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dateKeyRange(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let k = from; daysBetween(k, to) >= 0; k = addDays(k, 1)) out.push(k);
  return out;
}
