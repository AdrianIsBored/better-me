/** Pure habit rules: schedules, due checks, streaks and reminder planning. No React or DB. */
import { occursOn, type RecurrenceRule } from '@/core/schedule/recurrence';
import { isInQuietHours } from '@/core/notifications/planner';
import { addDays, atTime, dateKeyRange, daysBetween, parseTime, toDateKey, type DateKey, type TimeOfDay } from '@/core/time';
import { goalLevel } from '@/core/ui/yearGridLogic';

export type Slot = 'morning' | 'evening';
export const SLOTS: Slot[] = ['morning', 'evening'];
export const SLOT_LABEL: Record<Slot, string> = { morning: 'Morning', evening: 'Evening' };
export type HabitSlot = Slot | 'both';
export const slotsOf = (s: HabitSlot): Slot[] => (s === 'both' ? SLOTS : [s]);

export type Rule = { kind: 'daily' } | { kind: 'weekly'; days: number[] } | { kind: 'everyN'; n: number };
export interface Phase {
  start: DateKey;
  rule: Rule;
}
export type Schedule = (Rule & { start?: DateKey }) | { kind: 'phases'; phases: Phase[] };

/** The schedule in force from a date on. Edits add a version, so past days keep their meaning. */
export interface Version {
  from: DateKey;
  /** null = paused (archived). */
  schedule: Schedule | null;
  /** Morning, evening or both, from this date. Missing = the habit's current one. */
  slot?: HabitSlot;
  /** On a paused version: the schedule to go back to when restored. */
  resume?: Schedule;
}

export interface Habit {
  id: number;
  name: string;
  icon: string;
  color: string;
  slot: HabitSlot;
  /** Prescription item: shown as on/off nights, never given a default schedule. */
  rx: boolean;
  sort: number;
  archived: boolean;
  /** Empty = not set up yet. Oldest first. */
  versions: Version[];
}

function toRecurrence(rule: Rule, start: DateKey | undefined): RecurrenceRule {
  if (rule.kind === 'daily') return { freq: 'daily', start };
  if (rule.kind === 'weekly') return { freq: 'weekly', byWeekday: rule.days, start };
  return { freq: 'everyNDays', interval: rule.n, start };
}

export function isOn(schedule: Schedule, date: DateKey): boolean {
  if (schedule.kind !== 'phases') return occursOn(toRecurrence(schedule, schedule.start), date);
  let current: Phase | undefined;
  for (const p of schedule.phases) {
    if (daysBetween(p.start, date) >= 0 && (!current || daysBetween(current.start, p.start) >= 0)) current = p;
  }
  return current ? occursOn(toRecurrence(current.rule, current.start), date) : false;
}

function versionOn(versions: Version[], date: DateKey): Version | undefined {
  let out: Version | undefined;
  for (const v of versions) if (daysBetween(v.from, date) >= 0) out = v;
  return out;
}

export const scheduleOn = (versions: Version[], date: DateKey): Schedule | null => versionOn(versions, date)?.schedule ?? null;

/** The slots a habit had on a date, so switching to "both" today doesn't make past days look half done. */
export const slotsOn = (h: Pick<Habit, 'versions' | 'slot'>, date: DateKey): Slot[] =>
  slotsOf(versionOn(h.versions, date)?.slot ?? h.slot);

export function isDue(habit: Pick<Habit, 'versions'>, date: DateKey): boolean {
  const s = scheduleOn(habit.versions, date);
  return s != null && isOn(s, date);
}

export const latestSchedule = (h: Pick<Habit, 'versions'>): Schedule | null =>
  h.versions.length ? h.versions[h.versions.length - 1].schedule : null;

/** Adds a schedule that applies from `from`, replacing anything that started then or later. */
export function withVersion(
  versions: Version[],
  from: DateKey,
  schedule: Schedule | null,
  extra: Pick<Version, 'slot' | 'resume'> = {},
): Version[] {
  return [...versions.filter((v) => daysBetween(v.from, from) > 0), { from, schedule, ...extra }];
}

export const checkKey = (habitId: number, date: DateKey, slot: Slot) => `${habitId}:${date}:${slot}`;

export interface DueCheck {
  habit: Habit;
  slot: Slot;
  done: boolean;
}

/**
 * Every check due on a date, morning first, in the habits' order. Archiving pauses the schedule from that day,
 * so earlier days still count the habit and re-recording one doesn't change its goal.
 */
export function dueChecks(habits: Habit[], date: DateKey, done: ReadonlySet<string>): DueCheck[] {
  const sorted = habits.filter((h) => isDue(h, date)).sort((a, b) => a.sort - b.sort || a.id - b.id);
  return SLOTS.flatMap((slot) =>
    sorted
      .filter((h) => slotsOn(h, date).includes(slot))
      .map((habit) => ({ habit, slot, done: done.has(checkKey(habit.id, date, slot)) })),
  );
}

export type DayState = 'done' | 'partial' | 'missed' | 'open' | 'off';

/** `open` = due today and not ticked yet. Days off are neutral, even if something was ticked. */
export function dayState(habit: Habit, date: DateKey, today: DateKey, done: ReadonlySet<string>): DayState {
  const { ticked, total } = dayCount(habit, date, done);
  if (ticked === total) return 'done';
  if (!isDue(habit, date)) return ticked ? 'partial' : 'off';
  if (ticked) return 'partial';
  return date === today ? 'open' : 'missed';
}

/** Due days in a row with every check done. Days off are skipped; an unfinished today doesn't break it. */
export function habitStreak(habit: Habit, today: DateKey, done: ReadonlySet<string>): number {
  const first = habit.versions[0]?.from;
  if (!first) return 0;
  let streak = 0;
  for (let d = today; daysBetween(first, d) >= 0; d = addDays(d, -1)) {
    if (!isDue(habit, d)) continue;
    if (dayState(habit, d, today, done) === 'done') streak++;
    else if (d !== today) break;
  }
  return streak;
}

/** How many of a habit's checks were ticked on a date. */
export function dayCount(habit: Habit, date: DateKey, done: ReadonlySet<string>): { ticked: number; total: number } {
  const slots = slotsOn(habit, date);
  return { ticked: slots.filter((s) => done.has(checkKey(habit.id, date, s))).length, total: slots.length };
}

/** Year grid shades for one habit. */
export function habitLevels(habit: Habit, from: DateKey, to: DateKey, done: ReadonlySet<string>): Map<DateKey, number> {
  const out = new Map<DateKey, number>();
  for (const date of dateKeyRange(from, to)) {
    const { ticked, total } = dayCount(habit, date, done);
    if (ticked) out.set(date, goalLevel(ticked, total));
  }
  return out;
}

/** What History says about a day. */
export function dayText(habit: Habit, date: DateKey, today: DateKey, done: ReadonlySet<string>): string {
  const state = dayState(habit, date, today, done);
  if (state === 'partial') {
    const { ticked, total } = dayCount(habit, date, done);
    return `${ticked} of ${total} done`;
  }
  if (state === 'off') return date < (habit.versions[0]?.from ?? today) ? 'not started yet' : 'day off';
  return { done: 'done', missed: 'not ticked', open: 'still to do' }[state];
}

/** The checks History lets you change: the ones due that day, plus stray ticks so they can be removed. */
export function editableChecks(habit: Habit, date: DateKey, done: ReadonlySet<string>): { slot: Slot; done: boolean }[] {
  const due = isDue(habit, date);
  return slotsOn(habit, date)
    .map((slot) => ({ slot, done: done.has(checkKey(habit.id, date, slot)) }))
    .filter((c) => due || c.done);
}

export const shortSummary = (done: number, total: number) => `${done} / ${total} habits`;

export function currentSlot(window: { start: Date; end: Date }, now: Date): Slot {
  return now.getTime() < (window.start.getTime() + window.end.getTime()) / 2 ? 'morning' : 'evening';
}

/** The line under "Habits" on Today: what is left now, or else the whole day. */
export function statusText(checks: readonly Pick<DueCheck, 'slot' | 'done'>[], current: Slot | null): string {
  if (!checks.length) return 'Nothing to check off today';
  const left = checks.filter((c) => !c.done);
  if (!left.length) return 'All done';
  const now = left.filter((c) => c.slot === current).length;
  return current && now ? `${SLOT_LABEL[current]}: ${now} left` : `${checks.length - left.length} of ${checks.length} done`;
}

export interface ReminderInput {
  window: { start: Date; end: Date };
  now: Date;
  morningAfterMin: number;
  eveningBeforeMin: number;
  /** Checks still to do per slot. */
  due: Record<Slot, number>;
  snoozeUntil: Partial<Record<Slot, number>>;
  /** When each slot's reminder was last planned for, to never send a second one. */
  planned: Partial<Record<Slot, number>>;
  quiet?: { start: TimeOfDay; end: TimeOfDay };
  /** Minutes from a slot's reminder to its follow-up. Missing = no follow-ups. */
  followUpMin?: number;
  /** When each slot's follow-up was last planned for. */
  followedUp?: Partial<Record<Slot, number>>;
}

export interface PlannedReminder {
  slot: Slot;
  at: Date;
  snoozed?: true;
  followUp?: true;
}

/** Each slot's reminder and, if wanted, its follow-up. */
export function planReminders(input: ReminderInput): PlannedReminder[] {
  const first = planFirst(input);
  return [...first, ...planFollowUps(input, first)];
}

/**
 * One nudge a while after a slot's reminder, planned or already sent. A snooze moves it along with the reminder,
 * but once it has been sent there is no other, even if that one is snoozed.
 */
function planFollowUps(input: ReminderInput, first: PlannedReminder[]): PlannedReminder[] {
  const { followUpMin, quiet, window } = input;
  if (followUpMin == null) return [];
  const now = input.now.getTime();
  const out: PlannedReminder[] = [];
  for (const slot of SLOTS) {
    if (input.due[slot] <= 0) continue;
    const sent = input.followedUp?.[slot];
    if (sent != null && sent <= now) continue;
    const planned = input.planned[slot];
    const base = first.find((r) => r.slot === slot)?.at.getTime() ?? (planned != null && planned <= now ? planned : null);
    if (base == null) continue;
    const at = new Date(base + followUpMin * 60_000);
    // Outside the day or in quiet hours it is dropped, not moved: the reminder itself was enough.
    if (at.getTime() <= now || at < window.start || at > window.end) continue;
    if (quiet && isInQuietHours(at, quiet.start, quiet.end)) continue;
    out.push({ slot, at, followUp: true });
  }
  return out;
}

/** At most one reminder per slot, inside the day window. A snooze fires exactly when asked. */
function planFirst(input: ReminderInput): PlannedReminder[] {
  const start = input.window.start.getTime();
  const end = input.window.end.getTime();
  const now = input.now.getTime();
  const clamp = (t: number) => Math.min(end, Math.max(start, t));
  const out: PlannedReminder[] = [];
  for (const slot of SLOTS) {
    if (input.due[slot] <= 0) continue;
    const snooze = input.snoozeUntil[slot];
    if (snooze != null && snooze > now) {
      out.push({ slot, at: new Date(snooze), snoozed: true });
      continue;
    }
    const planned = input.planned[slot];
    // Already sent: "I'm up" moving the window must not send it again.
    if (planned != null && planned <= now) continue;
    let at = clamp(slot === 'morning' ? start + input.morningAfterMin * 60_000 : end - input.eveningBeforeMin * 60_000);
    // Quiet hours would drop it, so move the morning one to when they end and the evening one to just before.
    if (input.quiet && isInQuietHours(new Date(at), input.quiet.start, input.quiet.end)) {
      const day = toDateKey(new Date(at));
      if (slot === 'morning') {
        at = atTime(day, parseTime(input.quiet.end)).getTime();
      } else {
        const before = parseTime(input.quiet.start) - 5;
        const same = atTime(day, before).getTime();
        // After midnight, the quiet hours began the evening before.
        at = same < at ? same : atTime(addDays(day, -1), before).getTime();
      }
      if (at < start || at > end) continue;
    }
    if (at > now) out.push({ slot, at: new Date(at) });
  }
  return out;
}

// --- Schedule form -------------------------------------------------------

export type Choice = 'daily' | 'weekly' | 'everyOther' | 'everyN';

export interface RuleDraft {
  /** undefined = nothing picked yet. */
  choice?: Choice;
  days: number[];
  n: number;
  start: DateKey;
}

export interface ScheduleDraft extends Omit<RuleDraft, 'choice'> {
  choice?: Choice | 'phases';
  phases: RuleDraft[];
}

export const emptyRule = (today: DateKey): RuleDraft => ({ days: [], n: 3, start: today });

function ruleFrom(d: RuleDraft): Rule | null {
  if (d.choice === 'daily') return { kind: 'daily' };
  if (d.choice === 'weekly') return d.days.length ? { kind: 'weekly', days: [...d.days].sort() } : null;
  if (d.choice === 'everyOther') return { kind: 'everyN', n: 2 };
  if (d.choice === 'everyN') return { kind: 'everyN', n: d.n };
  return null;
}

/** null while the form is incomplete. */
export function scheduleFrom(d: ScheduleDraft): Schedule | null {
  if (d.choice === 'phases') {
    const phases: Phase[] = [];
    for (const p of d.phases) {
      const rule = ruleFrom(p);
      if (!rule || phases.some((x) => x.start === p.start)) return null;
      phases.push({ start: p.start, rule });
    }
    phases.sort((a, b) => a.start.localeCompare(b.start));
    return phases.length ? { kind: 'phases', phases } : null;
  }
  const rule = ruleFrom({ ...d, choice: d.choice });
  if (!rule) return null;
  return rule.kind === 'everyN' ? { ...rule, start: d.start } : rule;
}

function ruleDraft(rule: Rule, start: DateKey): RuleDraft {
  return {
    choice: rule.kind === 'everyN' ? (rule.n === 2 ? 'everyOther' : 'everyN') : rule.kind,
    days: rule.kind === 'weekly' ? rule.days : [],
    n: rule.kind === 'everyN' ? rule.n : 3,
    start,
  };
}

export function draftFrom(s: Schedule | null, today: DateKey): ScheduleDraft {
  if (!s) return { ...emptyRule(today), phases: [] };
  if (s.kind === 'phases') {
    return { ...emptyRule(today), choice: 'phases', phases: s.phases.map((p) => ruleDraft(p.rule, p.start)) };
  }
  return { ...ruleDraft(s, s.start ?? today), phases: [] };
}
