import { minutesOfDay, parseTime, type TimeOfDay } from '../time';
import type { NotificationCandidate } from './types';

/** iOS keeps at most 64 pending local notifications; keep a few spare. */
export const IOS_CAPACITY = 60;
/** How far ahead to plan. Re-planned on every app open/foreground. */
export const HORIZON_DAYS = 3;

export function isInQuietHours(at: Date, quietStart: TimeOfDay, quietEnd: TimeOfDay): boolean {
  const s = parseTime(quietStart);
  const e = parseTime(quietEnd);
  if (s === e) return false;
  const m = minutesOfDay(at);
  return s < e ? m >= s && m < e : m >= s || m < e;
}

export interface PlanOptions {
  now: Date;
  horizonEnd: Date;
  capacity?: number;
  quietStart: TimeOfDay;
  quietEnd: TimeOfDay;
}

/**
 * Picks which reminders get one of iOS's limited slots.
 *
 * 1. Drop past ones, ones beyond the horizon, and ones in quiet hours.
 * 2. Dedupe by key (first wins).
 * 3. Rank by how soon (24h buckets), then priority, then time. Nearer days
 *    are fully covered before later ones because we top up on every app open.
 * 4. Return the winners in chronological order.
 */
export function planNotifications(candidates: NotificationCandidate[], opts: PlanOptions): NotificationCandidate[] {
  const capacity = opts.capacity ?? IOS_CAPACITY;
  const minTime = opts.now.getTime() + 5_000;
  const seen = new Set<string>();
  const eligible: NotificationCandidate[] = [];
  for (const c of candidates) {
    const t = c.fireAt.getTime();
    if (!Number.isFinite(t) || t < minTime || t > opts.horizonEnd.getTime()) continue;
    if (!c.ignoreQuietHours && isInQuietHours(c.fireAt, opts.quietStart, opts.quietEnd)) continue;
    if (seen.has(c.key)) continue;
    seen.add(c.key);
    eligible.push(c);
  }
  const bucket = (c: NotificationCandidate) => Math.floor((c.fireAt.getTime() - opts.now.getTime()) / 86_400_000);
  const ranked = [...eligible].sort(
    (a, b) => bucket(a) - bucket(b) || b.priority - a.priority || a.fireAt.getTime() - b.fireAt.getTime(),
  );
  return ranked.slice(0, capacity).sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

/** Identifies a reminder's content; if it changes, the OS notification is replaced. */
export function fingerprint(c: NotificationCandidate): string {
  return [c.fireAt.getTime(), c.title, c.body, c.categoryId ?? '', JSON.stringify(c.data ?? {})].join('|');
}

export interface ScheduledRecord {
  key: string;
  osId: string;
  fingerprint: string;
}

/** What to cancel and what to (re)schedule to go from `existing` to `desired`. */
export function diffSchedule(desired: NotificationCandidate[], existing: ScheduledRecord[]) {
  const desiredByKey = new Map(desired.map((c) => [c.key, c]));
  const toCancel: ScheduledRecord[] = [];
  const keep = new Set<string>();
  for (const e of existing) {
    const d = desiredByKey.get(e.key);
    if (d && fingerprint(d) === e.fingerprint && !keep.has(e.key)) keep.add(e.key);
    else toCancel.push(e);
  }
  const toAdd = desired.filter((c) => !keep.has(c.key));
  return { toCancel, toAdd, kept: keep.size };
}
