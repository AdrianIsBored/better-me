import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import { toDateKey, type DateKey } from '@/core/time';

import {
  checkKey,
  dueChecks,
  latestSchedule,
  shortSummary,
  slotsOf,
  withVersion,
  type Habit,
  type HabitSlot,
  type Schedule,
  type Slot,
  type Version,
} from './logic';

export const MODULE_ID = 'habits';
export const HABITS_COLOR = '#7C6BD6';

interface Seed {
  name: string;
  icon: string;
  color: string;
  slot: HabitSlot;
  rx: boolean;
  schedule: Schedule | null;
}

const SEEDS: Seed[] = [
  { name: 'Brush teeth', icon: 'mouth', color: '#3FA7C9', slot: 'both', rx: false, schedule: { kind: 'daily' } },
  { name: 'Wash face', icon: 'drop', color: '#4F7DF3', slot: 'both', rx: false, schedule: { kind: 'daily' } },
  // No schedule: only the user's prescriber decides which nights.
  { name: 'Tretinoin', icon: 'moon.stars', color: HABITS_COLOR, slot: 'evening', rx: true, schedule: null },
];

export const habitsMigrations: Migration[] = [
  {
    version: 1,
    name: 'habits, checks and reminders',
    up: `
      CREATE TABLE habits_habits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        slot TEXT NOT NULL,          -- 'morning' | 'evening' | 'both'
        rx INTEGER NOT NULL DEFAULT 0,
        sort INTEGER NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0,
        versions TEXT NOT NULL       -- JSON [{from, schedule}]; [] = not set up
      );
      CREATE TABLE habits_checks (
        habit_id INTEGER NOT NULL,
        date TEXT NOT NULL,          -- YYYY-MM-DD (local)
        slot TEXT NOT NULL,          -- 'morning' | 'evening'
        ts INTEGER NOT NULL,
        source TEXT NOT NULL,        -- 'app' | 'notification'
        PRIMARY KEY (habit_id, date, slot)
      );
      CREATE TABLE habits_reminders (
        date TEXT NOT NULL,
        slot TEXT NOT NULL,
        planned_at INTEGER,
        snooze_until INTEGER,
        PRIMARY KEY (date, slot)
      );
    `,
  },
  {
    // A migration runs once per database, so deleted seeds stay deleted and imports don't duplicate them.
    version: 2,
    name: 'starter habits',
    up: async (db) => {
      const today = toDateKey(new Date());
      for (const [i, s] of SEEDS.entries()) {
        const versions: Version[] = s.schedule ? [{ from: today, schedule: s.schedule, slot: s.slot }] : [];
        await db.runAsync(
          'INSERT INTO habits_habits (name, icon, color, slot, rx, sort, versions) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [s.name, s.icon, s.color, s.slot, s.rx ? 1 : 0, i + 1, JSON.stringify(versions)],
        );
      }
    },
  },
  {
    version: 3,
    name: 'follow-up reminders',
    up: 'ALTER TABLE habits_reminders ADD COLUMN followup_at INTEGER;',
  },
];

interface HabitRow {
  id: number;
  name: string;
  icon: string;
  color: string;
  slot: HabitSlot;
  rx: number;
  sort: number;
  archived: number;
  versions: string;
}

/** All habits, archived ones included, in order. */
export async function allHabits(ctx: ModuleContext): Promise<Habit[]> {
  const rows = await ctx.db.getAllAsync<HabitRow>('SELECT * FROM habits_habits ORDER BY sort, id', []);
  return rows.map((r) => ({ ...r, rx: r.rx === 1, archived: r.archived === 1, versions: JSON.parse(r.versions) }));
}

/** Keys (see checkKey) of the checks ticked between two dates. */
export async function doneBetween(ctx: ModuleContext, from: DateKey, to: DateKey): Promise<Set<string>> {
  const rows = await ctx.db.getAllAsync<{ habit_id: number; date: string; slot: Slot }>(
    'SELECT habit_id, date, slot FROM habits_checks WHERE date BETWEEN ? AND ?',
    [from, to],
  );
  return new Set(rows.map((r) => checkKey(r.habit_id, r.date, r.slot)));
}

export async function checksFor(ctx: ModuleContext, date: DateKey) {
  return dueChecks(await allHabits(ctx), date, await doneBetween(ctx, date, date));
}

export async function summaryFor(ctx: ModuleContext, date: DateKey) {
  const checks = await checksFor(ctx, date);
  if (!checks.length) return null;
  const done = checks.filter((c) => c.done).length;
  return {
    value: done,
    target: checks.length,
    unit: 'habits',
    short: shortSummary(done, checks.length),
  };
}

async function changed(ctx: ModuleContext, date: DateKey, now = new Date()) {
  if (date < toDateKey(now)) {
    const s = await summaryFor(ctx, date);
    if (s) await ctx.progress.correct(MODULE_ID, date, s.value, s.target);
  }
  ctx.progress.changed(MODULE_ID, date);
}

export async function setChecked(
  ctx: ModuleContext,
  checks: { habitId: number; slot: Slot }[],
  date: DateKey,
  on: boolean,
  opts: { source?: 'app' | 'notification'; now?: Date } = {},
) {
  if (!checks.length) return;
  for (const c of checks) {
    if (on) {
      await ctx.db.runAsync(
        'INSERT OR IGNORE INTO habits_checks (habit_id, date, slot, ts, source) VALUES (?, ?, ?, ?, ?)',
        [c.habitId, date, c.slot, (opts.now ?? new Date()).getTime(), opts.source ?? 'app'],
      );
    } else {
      await ctx.db.runAsync('DELETE FROM habits_checks WHERE habit_id = ? AND date = ? AND slot = ?', [
        c.habitId,
        date,
        c.slot,
      ]);
    }
  }
  await changed(ctx, date, opts.now);
}

export interface HabitInput {
  name: string;
  icon: string;
  color: string;
  slot: HabitSlot;
  /** null = leave not set up. */
  schedule: Schedule | null;
}

/** Creates a habit, or updates one. A changed schedule applies from today. */
export async function saveHabit(ctx: ModuleContext, id: number | null, input: HabitInput, today = toDateKey(new Date())) {
  const habits = await allHabits(ctx);
  const old = habits.find((h) => h.id === id);
  const slot = old?.rx ? 'evening' : input.slot;
  let versions = old?.versions ?? [];
  const sameSchedule = JSON.stringify(input.schedule) === JSON.stringify(old ? latestSchedule(old) : null);
  if (input.schedule && (!sameSchedule || slot !== old?.slot)) {
    versions = withVersion(versions, today, input.schedule, { slot });
  }
  const values = [input.name.trim(), input.icon, input.color, slot, JSON.stringify(versions)];
  if (old) {
    await ctx.db.runAsync('UPDATE habits_habits SET name = ?, icon = ?, color = ?, slot = ?, versions = ? WHERE id = ?', [
      ...values,
      old.id,
    ]);
  } else {
    await ctx.db.runAsync(
      'INSERT INTO habits_habits (name, icon, color, slot, versions, sort) VALUES (?, ?, ?, ?, ?, ?)',
      [...values, Math.max(0, ...habits.map((h) => h.sort)) + 1],
    );
  }
  await changed(ctx, today);
}

export async function setArchived(ctx: ModuleContext, id: number, archived: boolean, today = toDateKey(new Date())) {
  const h = (await allHabits(ctx)).find((x) => x.id === id);
  if (!h || h.archived === archived) return;
  // Paused days stay neutral after restoring, and restoring brings back exactly the schedule that was paused.
  const last = h.versions.at(-1);
  let versions = h.versions;
  if (archived && last?.schedule) versions = withVersion(versions, today, null, { slot: h.slot, resume: last.schedule });
  if (!archived && last?.resume) versions = withVersion(versions, today, last.resume, { slot: h.slot });
  await ctx.db.runAsync('UPDATE habits_habits SET archived = ?, versions = ? WHERE id = ?', [
    archived ? 1 : 0,
    JSON.stringify(versions),
    id,
  ]);
  await changed(ctx, today);
}

export async function deleteHabit(ctx: ModuleContext, id: number) {
  await ctx.db.runAsync('DELETE FROM habits_checks WHERE habit_id = ?', [id]);
  await ctx.db.runAsync('DELETE FROM habits_habits WHERE id = ?', [id]);
  await changed(ctx, toDateKey(new Date()));
}

/** Moves a habit one place up (-1) or down (1) among the active ones. */
export async function moveHabit(ctx: ModuleContext, id: number, by: -1 | 1) {
  const list = (await allHabits(ctx)).filter((h) => !h.archived);
  const i = list.findIndex((h) => h.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  // One statement: a transaction here could collide with the reminder planner's.
  await ctx.db.runAsync(
    `UPDATE habits_habits SET sort = CASE id ${list.map(() => 'WHEN ? THEN ?').join(' ')} END
     WHERE id IN (${list.map(() => '?').join(', ')})`,
    [...list.flatMap((h, n) => [h.id, n + 1]), ...list.map((h) => h.id)],
  );
  await changed(ctx, toDateKey(new Date()));
}

/** Slots a habit has, for ticking from outside the card. */
export const checksOf = (h: Habit) => slotsOf(h.slot).map((slot) => ({ habitId: h.id, slot }));
