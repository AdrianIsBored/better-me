import { addDays, weekday, type DateKey } from '../time';

export const GRID_WEEKS = 53;

/** Monday of the week containing `day`. */
export function weekStart(day: DateKey): DateKey {
  return addDays(day, -((weekday(day) + 6) % 7));
}

/** The first day a year grid shows. */
export const gridStart = (today: DateKey): DateKey => addDays(weekStart(today), -7 * (GRID_WEEKS - 1));

export interface GridDay {
  date: DateKey;
  /** Column (week, oldest first) and row (Monday first). */
  col: number;
  row: number;
  /** 0 = empty, 1–4 = darker for more. */
  level: number;
}

/** A year of days laid out like GitHub's contribution graph, ending today. */
export function yearGrid(today: DateKey, levels: ReadonlyMap<DateKey, number>): { days: GridDay[]; months: { col: number; date: DateKey }[] } {
  const first = gridStart(today);
  const days: GridDay[] = [];
  const months: { col: number; date: DateKey }[] = [];
  for (let i = 0; ; i++) {
    const date = addDays(first, i);
    if (date > today) break;
    const col = Math.floor(i / 7);
    days.push({ date, col, row: i % 7, level: levels.get(date) ?? 0 });
    // Label the week containing the 1st, unless it would run off the right edge.
    if (date.endsWith('-01') && col < GRID_WEEKS - 2) months.push({ col, date });
  }
  return { days, months };
}

/** Shade for a day with `met` of `total` goals: full only when every goal was met. */
export function goalLevel(met: number, total: number): number {
  if (!total || !met) return 0;
  return met >= total ? 4 : Math.min(3, Math.max(1, Math.round((met / total) * 3)));
}
