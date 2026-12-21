/** Pure Water logic (unit-tested). No React, no database. */
import type { Intensity } from '@/core/settings';
import type { DayWindow } from '@/core/schedule/dayWindow';

export const TRAINING_DAY_TYPE = 'training';

export function computeTarget(args: {
  mode: 'auto' | 'manual';
  weightKg: number;
  mlPerKg: number;
  manualMl: number;
  dayTypes: string[];
  extraOnTrainingMl: number;
}): number {
  const base = args.mode === 'manual' ? args.manualMl : args.weightKg * args.mlPerKg;
  const extra = args.dayTypes.includes(TRAINING_DAY_TYPE) ? args.extraOnTrainingMl : 0;
  return Math.max(500, Math.round((base + extra) / 50) * 50);
}

export function intervalFor(setting: string, intensity: Intensity): number {
  if (setting !== 'auto') return Number(setting);
  return intensity === 'persistent' ? 60 : intensity === 'balanced' ? 90 : 150;
}

/** How much you "should" have drunk by `at`, finishing 1h before bedtime. */
export function expectedBy(window: DayWindow, target: number, at: Date): number {
  const start = window.start.getTime();
  const finish = Math.max(start + 3_600_000, window.end.getTime() - 3_600_000);
  const f = Math.min(1, Math.max(0, (at.getTime() - start) / (finish - start)));
  return Math.round((target * f) / 10) * 10;
}

export interface WaterSlot {
  kind: 'reminder' | 'followup' | 'snooze';
  at: Date;
  /** Expected intake at this time. */
  expected: number;
}

export interface PlanArgs {
  window: DayWindow;
  now: Date;
  target: number;
  /** Intake so far (0 for future days). */
  intake: number;
  /** Time of the last log today, or null. */
  lastLogAt: Date | null;
  intervalMin: number;
  /** Minutes after an ignored reminder to nudge again; null = no follow-ups. */
  followUpMin: number | null;
  /** Active snooze end, if any. */
  snoozeUntil: Date | null;
}

/**
 * Reminder slots for one day. A slot is kept only if you'd be behind pace
 * at that time with what you've drunk so far — so logging water (which
 * triggers a re-plan) automatically removes reminders you no longer need.
 */
export function planWaterSlots(a: PlanArgs): WaterSlot[] {
  if (a.intake >= a.target || a.intervalMin <= 0) return [];
  const start = a.window.start.getTime() + 30 * 60_000;
  const end = a.window.end.getTime() - 30 * 60_000;
  const step = a.intervalMin * 60_000;
  const now = a.now.getTime();
  const snoozeEnd = a.snoozeUntil && a.snoozeUntil.getTime() > now ? a.snoozeUntil.getTime() : null;

  const out: WaterSlot[] = [];
  const behindAt = (t: number) => a.intake < expectedBy(a.window, a.target, new Date(t));

  for (let t = start; t <= end; t += step) {
    const isFuture = t > now;
    if (isFuture && (snoozeEnd === null || t >= snoozeEnd) && behindAt(t)) {
      out.push({ kind: 'reminder', at: new Date(t), expected: expectedBy(a.window, a.target, new Date(t)) });
    }
    if (a.followUpMin !== null && a.followUpMin < a.intervalMin) {
      const f = t + a.followUpMin * 60_000;
      // Follow up only if you haven't logged since the reminder fired.
      const loggedSince = a.lastLogAt !== null && a.lastLogAt.getTime() >= t;
      const slotWasLive = snoozeEnd === null || t >= snoozeEnd;
      if (f > now && f <= end + 30 * 60_000 && !loggedSince && slotWasLive && behindAt(f)) {
        out.push({ kind: 'followup', at: new Date(f), expected: expectedBy(a.window, a.target, new Date(f)) });
      }
    }
  }
  if (snoozeEnd !== null && snoozeEnd <= end + 30 * 60_000) {
    out.push({ kind: 'snooze', at: new Date(snoozeEnd), expected: expectedBy(a.window, a.target, new Date(snoozeEnd)) });
  }
  return out.sort((x, y) => x.at.getTime() - y.at.getTime());
}

export function formatMl(ml: number): string {
  return ml >= 1000 ? `${(ml / 1000).toFixed(ml % 1000 === 0 ? 0 : 1)} L` : `${ml} ml`;
}

export function formatMlPlain(ml: number): string {
  return `${ml.toLocaleString('en-US')} ml`;
}
