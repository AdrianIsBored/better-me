/** Pure Gym logic: no React, no database. */
import type { DayWindow } from '@/core/schedule/dayWindow';

export const TRAINING = 'training';
export const SNOOZE_MIN = 30;

/** The day types for one day with the gym flag switched, keeping every other type. */
export function withTraining(types: string[], on: boolean): string[] {
  const rest = types.filter((t) => t !== TRAINING);
  return on ? [...rest, TRAINING] : rest;
}

export function sameTypes(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((t) => b.includes(t));
}

export interface SetValue {
  weight: number;
  reps: number;
}

/** Heavier than anything before, or the same weight for more reps. A first-ever set is not marked. */
export function isPersonalBest(set: SetValue, earlier: SetValue[]): boolean {
  return (
    earlier.length > 0 &&
    earlier.every((p) => set.weight > p.weight || (set.weight === p.weight && set.reps > p.reps))
  );
}

/** Ids of the sets that were a best when logged. `sets` is one exercise's history, oldest first. */
export function bestSetIds(sets: (SetValue & { id: number })[]): Set<number> {
  return new Set(sets.filter((s, i) => isPersonalBest(s, sets.slice(0, i))).map((s) => s.id));
}

/** The wheel only shows multiples of its step, so fall back to 0.5 for a value logged with another step. */
export function wheelStep(value: number, step: number): number {
  const n = value / step;
  return Math.abs(n - Math.round(n)) < 1e-6 ? step : 0.5;
}

export function formatSet(s: SetValue, bodyweight: boolean): string {
  if (!bodyweight) return `${s.weight} kg × ${s.reps}`;
  return s.weight > 0 ? `+${s.weight} kg × ${s.reps}` : `${s.reps} reps`;
}

/** Several sets on one line: "3 × 10 at 40 kg" when they are all the same, otherwise each of them. */
export function formatSets(sets: SetValue[], bodyweight: boolean): string {
  const [first] = sets;
  if (sets.length < 2 || sets.some((s) => s.weight !== first.weight || s.reps !== first.reps)) {
    return sets.map((s) => formatSet(s, bodyweight)).join(', ');
  }
  const same = `${sets.length} × ${first.reps}`;
  if (!bodyweight) return `${same} at ${first.weight} kg`;
  return first.weight > 0 ? `${same} at +${first.weight} kg` : same;
}

export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export const sessionsText = (done: number, goal: number) => `${done} of ${count(goal, 'session')} this week`;

/** Monday first; numbers are JS weekdays. */
export const WEEK = [
  { day: 1, name: 'Monday' },
  { day: 2, name: 'Tuesday' },
  { day: 3, name: 'Wednesday' },
  { day: 4, name: 'Thursday' },
  { day: 5, name: 'Friday' },
  { day: 6, name: 'Saturday' },
  { day: 0, name: 'Sunday' },
];

export function weekdaysText(days: number[]): string {
  if (days.length === 0) return 'None chosen';
  if (days.length === 7) return 'Every day';
  return WEEK.filter((w) => days.includes(w.day)).map((w) => w.name.slice(0, 3)).join(', ');
}

export function formatRest(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** When today's reminder should fire, or null if it should not. Always inside the day window. */
export function reminderTime(args: {
  window: Pick<DayWindow, 'start' | 'end'>;
  now: Date;
  afterMin: number;
  snoozedUntil: Date | null;
}): Date | null {
  const { window, now, afterMin, snoozedUntil } = args;
  const last = window.end.getTime() - SNOOZE_MIN * 60_000;
  const planned = Math.min(window.start.getTime() + afterMin * 60_000, last);
  const at = snoozedUntil ? snoozedUntil.getTime() : planned;
  if (at <= now.getTime() || at >= window.end.getTime()) return null;
  return new Date(at);
}

/** 1–4 per gym day, darker for more sets. A day marked by hand (no sets) is the lightest. */
export function setLevels(sets: ReadonlyMap<string, number>): Map<string, number> {
  const max = Math.max(1, ...sets.values());
  return new Map([...sets].map(([date, n]) => [date, Math.max(1, Math.ceil((n / max) * 4))]));
}

/**
 * Up to `max` workouts, the one done longest ago first, so Push, Pull and Legs take turns.
 * Starters only fill the places your own routines leave.
 */
export function suggestWorkouts<T extends { name: string }>(
  own: readonly T[],
  starters: readonly T[],
  lastDone: ReadonlyMap<string, string>,
  max = 3,
): (T & { last?: string })[] {
  const names = new Set(own.map((w) => w.name));
  const rotate = (list: readonly T[]) =>
    list
      .map((w) => ({ ...w, last: lastDone.get(w.name) }))
      .sort((a, b) => (a.last ?? '').localeCompare(b.last ?? ''));
  const spare = starters.filter((s) => !names.has(s.name)).slice(0, Math.max(0, max - own.length));
  return [...rotate(own), ...rotate(spare)].slice(0, max);
}
