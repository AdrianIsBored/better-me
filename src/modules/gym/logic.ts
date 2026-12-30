/** Pure Gym logic: no React, no database. */
import type { DayWindow } from '@/core/schedule/dayWindow';
import { addDays, weekday, type DateKey } from '@/core/time';

export const TRAINING = 'training';
export const SNOOZE_MIN = 30;

/** Monday of the week containing `day`. */
export function weekStart(day: DateKey): DateKey {
  return addDays(day, -((weekday(day) + 6) % 7));
}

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

export const GRID_WEEKS = 53;

export interface GridDay {
  date: DateKey;
  /** Column (week, oldest first) and row (Monday first). */
  col: number;
  row: number;
  /** 0 = didn't go, 1–4 = went, darker for more sets. */
  level: number;
}

/** A year of gym days laid out like GitHub's contribution graph, ending today. */
export function gymGrid(today: DateKey, sets: ReadonlyMap<DateKey, number>): { days: GridDay[]; months: { col: number; date: DateKey }[] } {
  const first = addDays(weekStart(today), -7 * (GRID_WEEKS - 1));
  const max = Math.max(1, ...sets.values());
  const days: GridDay[] = [];
  const months: { col: number; date: DateKey }[] = [];
  for (let i = 0; ; i++) {
    const date = addDays(first, i);
    if (date > today) break;
    const n = sets.get(date);
    const col = Math.floor(i / 7);
    days.push({ date, col, row: i % 7, level: n === undefined ? 0 : Math.max(1, Math.ceil((n / max) * 4)) });
    // Label the week containing the 1st, unless it would run off the right edge.
    if (date.endsWith('-01') && col < GRID_WEEKS - 2) months.push({ col, date });
  }
  return { days, months };
}
