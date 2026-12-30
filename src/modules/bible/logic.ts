/** Pure Bible logic (unit-tested). No React, no database. */
import type { DayWindow } from '@/core/schedule/dayWindow';
import { addDays, daysBetween, type DateKey } from '@/core/time';

const EPOCH: DateKey = '2026-01-01';

export interface ReadRecord {
  storyId: string;
  date: DateKey;
  ts: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * Position in a list of `length` for a date. Steps through the list with a
 * stride coprime to its length, so any `length` consecutive days are all
 * different while neighbouring entries don't come up back to back.
 */
export function verseIndex(dateKey: DateKey, length: number): number {
  let step = Math.max(1, Math.round(length * 0.618));
  while (gcd(step, length) !== 1) step++;
  const day = daysBetween(EPOCH, dateKey);
  return (((day * step) % length) + length) % length;
}

export function verseFor<T>(dateKey: DateKey, verses: readonly T[]): T {
  return verses[verseIndex(dateKey, verses.length)];
}

/** Stories read in the current round. A new, empty round starts once every story has been read. */
export function currentRound(stories: readonly { id: string }[], reads: readonly ReadRecord[]): Set<string> {
  const known = new Set(stories.map((s) => s.id));
  const round = new Set<string>();
  for (const r of reads.filter((x) => known.has(x.storyId)).sort((a, b) => a.ts - b.ts)) {
    round.add(r.storyId);
    if (round.size === known.size) round.clear();
  }
  return round;
}

/**
 * The first story, in the given order, not yet read in the current round. Judged
 * by what was read before `dateKey`, so it stays put for the whole day.
 */
export function storyFor<T extends { id: string }>(
  stories: readonly T[],
  reads: readonly ReadRecord[],
  dateKey: DateKey,
): T {
  const round = currentRound(stories, reads.filter((r) => r.date < dateKey));
  return stories.find((s) => !round.has(s.id)) ?? stories[0];
}

/**
 * What to read after finishing `storyId`: the next unread story of its series,
 * then earlier ones that were skipped, then the first unread of any series.
 * Null when that story completed the round.
 */
export function storyAfter<T extends { id: string }>(
  series: readonly { stories: readonly T[] }[],
  reads: readonly ReadRecord[],
  storyId: string,
): T | null {
  const all = series.flatMap((s) => s.stories);
  const round = currentRound(all, reads);
  if (round.size === 0) return null;
  const own = series.find((s) => s.stories.some((x) => x.id === storyId))?.stories ?? [];
  const at = own.findIndex((s) => s.id === storyId);
  const candidates = [...own.slice(at + 1), ...own.slice(0, Math.max(0, at)), ...all];
  return candidates.find((s) => s.id !== storyId && !round.has(s.id)) ?? null;
}

export function readOn(reads: readonly ReadRecord[], dateKey: DateKey): boolean {
  return reads.some((r) => r.date === dateKey);
}

/** Consecutive days with a read, ending today (or yesterday if today is still open). */
export function readingStreak(reads: readonly ReadRecord[], today: DateKey): number {
  const days = new Set(reads.map((r) => r.date));
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export interface ReminderArgs {
  window: DayWindow;
  now: Date;
  /** Minutes after the start of the day window. */
  offsetMin: number;
  readToday: boolean;
  /** Active snooze end for this day, if any. */
  snoozeUntil: Date | null;
}

/** When to remind on one day, or null. At most one, always inside the day window. */
export function planReadingReminder(a: ReminderArgs): Date | null {
  if (a.readToday) return null;
  const start = a.window.start.getTime();
  const end = a.window.end.getTime();
  const snooze = a.snoozeUntil?.getTime() ?? 0;
  if (snooze > a.now.getTime()) return snooze <= end ? new Date(snooze) : null;
  const at = Math.max(start, Math.min(start + Math.max(0, a.offsetMin) * 60_000, end - 15 * 60_000));
  return at > a.now.getTime() ? new Date(at) : null;
}

/** bible.com link (World English Bible). Opens the YouVersion app when installed. */
export function passageUrl(passage: string): string {
  return `https://www.bible.com/bible/206/${passage}.WEB`;
}
