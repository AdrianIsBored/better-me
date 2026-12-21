import { atTime, parseTime, toDateKey, type DateKey, type TimeOfDay } from '../time';

/** The span of a day in which daytime reminders may fire. */
export interface DayWindow {
  dateKey: DateKey;
  start: Date;
  end: Date;
  /** 'tapped' = you pressed "I'm up"; 'default' = your default wake time. */
  source: 'tapped' | 'default';
}

export function computeDayWindow(args: {
  dateKey: DateKey;
  wokeAt: number | null;
  defaultWake: TimeOfDay;
  bedtime: TimeOfDay;
}): DayWindow {
  const wakeMin = parseTime(args.defaultWake);
  let bedMin = parseTime(args.bedtime);
  // A bedtime at or before wake time means after midnight (e.g. wake 08:00, bed 00:30).
  if (bedMin <= wakeMin) bedMin += 1440;

  const tapped = args.wokeAt != null && toDateKey(new Date(args.wokeAt)) === args.dateKey;
  const start = tapped ? new Date(args.wokeAt!) : atTime(args.dateKey, wakeMin);
  let end = atTime(args.dateKey, bedMin);
  // If you got up very late, still give a minimum 4h window.
  if (end.getTime() - start.getTime() < 4 * 3_600_000) end = new Date(start.getTime() + 4 * 3_600_000);
  return { dateKey: args.dateKey, start, end, source: tapped ? 'tapped' : 'default' };
}

/** Fraction (0–1) of the waking window elapsed at `at`. */
export function windowProgress(w: DayWindow, at: Date): number {
  const span = w.end.getTime() - w.start.getTime();
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (at.getTime() - w.start.getTime()) / span));
}
