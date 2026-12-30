export type DayPhase = 'morning' | 'day' | 'evening';

const HOURS = 3_600_000;

/**
 * Morning runs from 4 hours before waking to 3 hours after, evening from 3 hours before bedtime.
 * Just after midnight still counts as evening, so a late night isn't greeted with "Good morning".
 */
export function dayPhase(window: { start: Date; end: Date }, now: Date): DayPhase {
  const at = now.getTime();
  if (at >= window.end.getTime() - 3 * HOURS || at < window.start.getTime() - 4 * HOURS) return 'evening';
  return at < window.start.getTime() + 3 * HOURS ? 'morning' : 'day';
}
