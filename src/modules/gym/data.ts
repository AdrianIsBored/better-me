import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import { occursOn } from '@/core/schedule/recurrence';
import { addDays, fromDateKey, toDateKey, type DateKey } from '@/core/time';
import { weekStart } from '@/core/ui/yearGridLogic';

import { COMMON_EXERCISES, TEMPLATES, type Muscle } from './exercises';
import { bestSetIds, sameTypes, TRAINING, withTraining, type SetValue } from './logic';

export const MODULE_ID = 'gym';
export const DAYS_RULE_ID = 'gym:days';

export const gymMigrations: Migration[] = [
  {
    version: 1,
    name: 'exercises, routines and workouts',
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE gym_exercises (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          muscle TEXT NOT NULL,
          bodyweight INTEGER NOT NULL DEFAULT 0,
          custom INTEGER NOT NULL DEFAULT 0,
          archived INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE gym_routines (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL
        );
        CREATE TABLE gym_routine_exercises (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          routine_id INTEGER NOT NULL,
          exercise_id INTEGER NOT NULL,
          position INTEGER NOT NULL
        );
        CREATE TABLE gym_workouts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,            -- local day it was started
          started_at INTEGER NOT NULL,
          finished_at INTEGER,           -- NULL while in progress
          name TEXT NOT NULL
        );
        CREATE TABLE gym_workout_exercises (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          workout_id INTEGER NOT NULL,
          exercise_id INTEGER NOT NULL,
          name TEXT NOT NULL,            -- snapshot, so later edits don't change history
          bodyweight INTEGER NOT NULL,
          position INTEGER NOT NULL
        );
        CREATE TABLE gym_sets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          workout_exercise_id INTEGER NOT NULL,
          weight REAL NOT NULL,          -- kg
          reps INTEGER NOT NULL,
          ts INTEGER NOT NULL
        );
        CREATE INDEX gym_workouts_date ON gym_workouts(date);
        CREATE INDEX gym_workout_exercises_workout ON gym_workout_exercises(workout_id);
        CREATE INDEX gym_sets_exercise ON gym_sets(workout_exercise_id);
      `);
      for (const [name, muscle, bodyweight] of COMMON_EXERCISES) {
        await db.runAsync('INSERT INTO gym_exercises (name, muscle, bodyweight) VALUES (?, ?, ?)', [
          name,
          muscle,
          bodyweight ? 1 : 0,
        ]);
      }
    },
  },
];

export const GYM_TABLES = [
  'gym_exercises',
  'gym_routines',
  'gym_routine_exercises',
  'gym_workouts',
  'gym_workout_exercises',
  'gym_sets',
];

export interface Exercise {
  id: number;
  name: string;
  muscle: Muscle;
  bodyweight: number;
  custom: number;
  archived: number;
}

export interface Routine {
  id: number;
  name: string;
  exercises: { rowId: number; exerciseId: number; name: string }[];
}

export interface Workout {
  id: number;
  date: DateKey;
  started_at: number;
  finished_at: number | null;
  name: string;
}

export interface LoggedSet extends SetValue {
  id: number;
}

export interface WorkoutExercise {
  id: number;
  exerciseId: number;
  name: string;
  bodyweight: boolean;
  sets: (LoggedSet & { best: boolean })[];
  /** The same exercise in the latest earlier finished workout. */
  last: { date: DateKey; sets: LoggedSet[] } | null;
}

export interface WorkoutDetail extends Workout {
  exercises: WorkoutExercise[];
}

const changed = (ctx: ModuleContext, date: DateKey = toDateKey(new Date())) => ctx.progress.changed(MODULE_ID, date);

const STALE_MS = 6 * 3_600_000;
const NO_SETS = `NOT EXISTS (
  SELECT 1 FROM gym_workout_exercises e JOIN gym_sets s ON s.workout_exercise_id = e.id WHERE e.workout_id = gym_workouts.id)`;

/** Exercises left behind when a workout without sets is removed. */
const dropOrphans = (ctx: ModuleContext) =>
  ctx.db.runAsync('DELETE FROM gym_workout_exercises WHERE workout_id NOT IN (SELECT id FROM gym_workouts)', []);

/** Core only records today, so a change to an earlier gym day updates its record here (if it has one). */
async function recordPast(ctx: ModuleContext, date: DateKey | undefined) {
  if (date) await ctx.progress.correct(MODULE_ID, date, (await finishedOn(ctx, date)) ? 1 : 0);
}

/* ---------- Gym days ---------- */

export function gymWeekdays(ctx: ModuleContext): number[] {
  return ctx.settings.getState<number[]>('weekdays', []);
}

/** Keeps the shared schedule rule in step with the chosen weekdays and whether the module is on. */
export async function syncGymRule(ctx: ModuleContext, enabled?: boolean) {
  if (enabled === undefined) {
    const row = await ctx.db.getFirstAsync<{ enabled: number }>(
      'SELECT enabled FROM module_state WHERE module_id = ?',
      [MODULE_ID],
    );
    enabled = row ? row.enabled === 1 : true;
  }
  const byWeekday = gymWeekdays(ctx);
  const current = (await ctx.schedule.rules()).find((r) => r.id === DAYS_RULE_ID);
  if (!enabled || byWeekday.length === 0) {
    if (current) await ctx.schedule.removeRule(DAYS_RULE_ID);
    return;
  }
  const rule = { freq: 'weekly' as const, byWeekday };
  if (current && JSON.stringify(current.rule) === JSON.stringify(rule)) return;
  await ctx.schedule.upsertRule({ id: DAYS_RULE_ID, owner: MODULE_ID, kind: 'dayType', label: TRAINING, rule });
}

export async function setGymWeekdays(ctx: ModuleContext, weekdays: number[]) {
  await ctx.settings.setState('weekdays', [...new Set(weekdays)].sort((a, b) => a - b));
  await syncGymRule(ctx);
  changed(ctx);
}

/**
 * One-off "Gym today" / "Not today". Only this date is touched and its other day types are kept.
 * If the result is what the rules say anyway, the override is cleared so the day follows them again.
 */
export async function setGymDay(ctx: ModuleContext, date: DateKey, on: boolean) {
  const types = withTraining((await ctx.schedule.getDayInfo(date)).dayTypes, on);
  const fromRules = [
    ...new Set(
      (await ctx.schedule.rules()).filter((r) => r.kind === 'dayType' && occursOn(r.rule, date)).map((r) => r.label),
    ),
  ];
  await ctx.schedule.setDayTypes(date, sameTypes(types, fromRules) ? null : types);
  changed(ctx, date);
}

/* ---------- Exercises and routines ---------- */

export function listExercises(ctx: ModuleContext): Promise<Exercise[]> {
  return ctx.db.getAllAsync<Exercise>(
    'SELECT * FROM gym_exercises WHERE archived = 0 ORDER BY name COLLATE NOCASE',
    [],
  );
}

/** Adds a custom exercise; an existing (or removed) one with the same name is reused. */
export async function addExercise(
  ctx: ModuleContext,
  e: { name: string; muscle: Muscle; bodyweight: boolean },
): Promise<number> {
  const name = e.name.trim();
  if (!name) throw new Error('Exercise needs a name');
  const existing = await ctx.db.getFirstAsync<{ id: number }>(
    'SELECT id FROM gym_exercises WHERE name = ? COLLATE NOCASE',
    [name],
  );
  let id = existing?.id;
  if (id === undefined) {
    const r = await ctx.db.runAsync(
      'INSERT INTO gym_exercises (name, muscle, bodyweight, custom) VALUES (?, ?, ?, 1)',
      [name, e.muscle, e.bodyweight ? 1 : 0],
    );
    id = r.lastInsertRowId;
  } else {
    await ctx.db.runAsync('UPDATE gym_exercises SET archived = 0 WHERE id = ?', [id]);
  }
  changed(ctx);
  return id;
}

export async function updateExercise(
  ctx: ModuleContext,
  id: number,
  e: { name: string; muscle: Muscle; bodyweight: boolean },
) {
  if (!e.name.trim()) return;
  await ctx.db.runAsync('UPDATE gym_exercises SET name = ?, muscle = ?, bodyweight = ? WHERE id = ?', [
    e.name.trim(),
    e.muscle,
    e.bodyweight ? 1 : 0,
    id,
  ]);
  changed(ctx);
}

export async function archiveExercise(ctx: ModuleContext, id: number) {
  await ctx.db.runAsync('UPDATE gym_exercises SET archived = 1 WHERE id = ?', [id]);
  await ctx.db.runAsync('DELETE FROM gym_routine_exercises WHERE exercise_id = ?', [id]);
  changed(ctx);
}

export async function listRoutines(ctx: ModuleContext): Promise<Routine[]> {
  const routines = await ctx.db.getAllAsync<{ id: number; name: string }>('SELECT * FROM gym_routines ORDER BY id', []);
  const rows = await ctx.db.getAllAsync<{ rowId: number; routine_id: number; exerciseId: number; name: string }>(
    `SELECT r.id AS rowId, r.routine_id, e.id AS exerciseId, e.name
     FROM gym_routine_exercises r JOIN gym_exercises e ON e.id = r.exercise_id ORDER BY r.position, r.id`,
    [],
  );
  return routines.map((r) => ({
    ...r,
    exercises: rows
      .filter((x) => x.routine_id === r.id)
      .map(({ rowId, exerciseId, name }) => ({ rowId, exerciseId, name })),
  }));
}

/** The last day each workout was finished, by name. */
export async function lastDone(ctx: ModuleContext): Promise<Map<string, DateKey>> {
  const rows = await ctx.db.getAllAsync<{ name: string; date: DateKey }>(
    'SELECT name, MAX(date) AS date FROM gym_workouts WHERE finished_at IS NOT NULL GROUP BY name',
    [],
  );
  return new Map(rows.map((r) => [r.name, r.date]));
}

export async function createRoutine(ctx: ModuleContext, name: string): Promise<number> {
  const r = await ctx.db.runAsync('INSERT INTO gym_routines (name) VALUES (?)', [name.trim() || 'Routine']);
  changed(ctx);
  return r.lastInsertRowId;
}

/** Ids of the named exercises, leaving out any the user has archived. */
async function exerciseIds(ctx: ModuleContext, names: readonly string[]): Promise<number[]> {
  const ids: number[] = [];
  for (const name of names) {
    const e = await ctx.db.getFirstAsync<{ id: number }>(
      'SELECT id FROM gym_exercises WHERE name = ? COLLATE NOCASE AND archived = 0',
      [name],
    );
    if (e) ids.push(e.id);
  }
  return ids;
}

/** Copies a starter template into the user's routines (once per name). */
export async function addTemplate(ctx: ModuleContext, templateName: string): Promise<number | null> {
  const template = TEMPLATES.find((t) => t.name === templateName);
  if (!template) return null;
  const existing = await ctx.db.getFirstAsync<{ id: number }>('SELECT id FROM gym_routines WHERE name = ?', [
    template.name,
  ]);
  if (existing) return existing.id;
  const id = await createRoutine(ctx, template.name);
  for (const exerciseId of await exerciseIds(ctx, template.exercises)) await addToRoutine(ctx, id, exerciseId);
  return id;
}

export async function renameRoutine(ctx: ModuleContext, id: number, name: string) {
  if (!name.trim()) return;
  await ctx.db.runAsync('UPDATE gym_routines SET name = ? WHERE id = ?', [name.trim(), id]);
  changed(ctx);
}

export async function deleteRoutine(ctx: ModuleContext, id: number) {
  await ctx.db.runAsync('DELETE FROM gym_routine_exercises WHERE routine_id = ?', [id]);
  await ctx.db.runAsync('DELETE FROM gym_routines WHERE id = ?', [id]);
  changed(ctx);
}

export async function addToRoutine(ctx: ModuleContext, routineId: number, exerciseId: number) {
  await ctx.db.runAsync(
    `INSERT INTO gym_routine_exercises (routine_id, exercise_id, position)
     SELECT ?, ?, COALESCE(MAX(position), 0) + 1 FROM gym_routine_exercises WHERE routine_id = ?`,
    [routineId, exerciseId, routineId],
  );
  changed(ctx);
}

export async function removeFromRoutine(ctx: ModuleContext, rowId: number) {
  await ctx.db.runAsync('DELETE FROM gym_routine_exercises WHERE id = ?', [rowId]);
  changed(ctx);
}

export async function moveUpInRoutine(ctx: ModuleContext, routineId: number, rowId: number) {
  const ids = (
    await ctx.db.getAllAsync<{ id: number }>(
      'SELECT id FROM gym_routine_exercises WHERE routine_id = ? ORDER BY position, id',
      [routineId],
    )
  ).map((r) => r.id);
  const i = ids.indexOf(rowId);
  if (i <= 0) return;
  [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
  for (const [position, id] of ids.entries()) {
    await ctx.db.runAsync('UPDATE gym_routine_exercises SET position = ? WHERE id = ?', [position + 1, id]);
  }
  changed(ctx);
}

/* ---------- Workouts ---------- */

export function activeWorkout(ctx: ModuleContext) {
  return ctx.db.getFirstAsync<Workout>(
    'SELECT * FROM gym_workouts WHERE finished_at IS NULL ORDER BY id DESC LIMIT 1',
    [],
  );
}

export function getWorkout(ctx: ModuleContext, id: number) {
  return ctx.db.getFirstAsync<Workout>('SELECT * FROM gym_workouts WHERE id = ?', [id]);
}

async function workoutDate(ctx: ModuleContext, id: number) {
  return (await getWorkout(ctx, id))?.date;
}

/** Returns the unfinished workout if there is one, else starts a new one (empty, or from a routine). */
/** `from` is one of the user's routines, or the name of a starter template. Neither is changed. */
export async function startWorkout(ctx: ModuleContext, from?: number | string, at = new Date()): Promise<number> {
  const active = await activeWorkout(ctx);
  if (active) return active.id;
  const routine = typeof from === 'number' ? (await listRoutines(ctx)).find((r) => r.id === from) : undefined;
  const template = typeof from === 'string' ? TEMPLATES.find((t) => t.name === from) : undefined;
  const r = await ctx.db.runAsync(
    // Atomic, so a fast double-tap can't start two.
    `INSERT INTO gym_workouts (date, started_at, name)
     SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM gym_workouts WHERE finished_at IS NULL)`,
    [toDateKey(at), at.getTime(), routine?.name ?? template?.name ?? 'Workout'],
  );
  if (r.changes === 0) return (await activeWorkout(ctx))!.id;
  const id = r.lastInsertRowId;
  const exercises = template ? await exerciseIds(ctx, template.exercises) : (routine?.exercises ?? []).map((e) => e.exerciseId);
  for (const exerciseId of exercises) await addWorkoutExercise(ctx, id, exerciseId);
  changed(ctx, toDateKey(at));
  return id;
}

export async function addWorkoutExercise(ctx: ModuleContext, workoutId: number, exerciseId: number): Promise<number> {
  const r = await ctx.db.runAsync(
    `INSERT INTO gym_workout_exercises (workout_id, exercise_id, name, bodyweight, position)
     SELECT ?, id, name, bodyweight,
       (SELECT COALESCE(MAX(position), 0) + 1 FROM gym_workout_exercises WHERE workout_id = ?)
     FROM gym_exercises WHERE id = ?`,
    [workoutId, workoutId, exerciseId],
  );
  changed(ctx, await workoutDate(ctx, workoutId));
  return r.lastInsertRowId;
}

export async function removeWorkoutExercise(ctx: ModuleContext, id: number) {
  const row = await ctx.db.getFirstAsync<{ workout_id: number }>(
    'SELECT workout_id FROM gym_workout_exercises WHERE id = ?',
    [id],
  );
  if (!row) return;
  await ctx.db.runAsync('DELETE FROM gym_sets WHERE workout_exercise_id = ?', [id]);
  await ctx.db.runAsync('DELETE FROM gym_workout_exercises WHERE id = ?', [id]);
  changed(ctx, await workoutDate(ctx, row.workout_id));
}

async function dateOfWorkoutExercise(ctx: ModuleContext, id: number) {
  const row = await ctx.db.getFirstAsync<{ date: string }>(
    `SELECT w.date FROM gym_workout_exercises we JOIN gym_workouts w ON w.id = we.workout_id WHERE we.id = ?`,
    [id],
  );
  return row?.date;
}

export async function addSet(ctx: ModuleContext, workoutExerciseId: number, set: SetValue, at = new Date()) {
  const r = await ctx.db.runAsync('INSERT INTO gym_sets (workout_exercise_id, weight, reps, ts) VALUES (?, ?, ?, ?)', [
    workoutExerciseId,
    set.weight,
    set.reps,
    at.getTime(),
  ]);
  changed(ctx, await dateOfWorkoutExercise(ctx, workoutExerciseId));
  return r.lastInsertRowId;
}

async function dateOfSet(ctx: ModuleContext, id: number) {
  const row = await ctx.db.getFirstAsync<{ weId: number }>(
    'SELECT workout_exercise_id AS weId FROM gym_sets WHERE id = ?',
    [id],
  );
  return row ? dateOfWorkoutExercise(ctx, row.weId) : undefined;
}

export async function updateSet(ctx: ModuleContext, id: number, set: SetValue) {
  await ctx.db.runAsync('UPDATE gym_sets SET weight = ?, reps = ? WHERE id = ?', [set.weight, set.reps, id]);
  changed(ctx, await dateOfSet(ctx, id));
}

export async function deleteSet(ctx: ModuleContext, id: number) {
  const date = await dateOfSet(ctx, id);
  await ctx.db.runAsync('DELETE FROM gym_sets WHERE id = ?', [id]);
  changed(ctx, date);
}

export async function deleteWorkout(ctx: ModuleContext, id: number) {
  const date = await workoutDate(ctx, id);
  await ctx.db.runAsync(
    'DELETE FROM gym_sets WHERE workout_exercise_id IN (SELECT id FROM gym_workout_exercises WHERE workout_id = ?)',
    [id],
  );
  await ctx.db.runAsync('DELETE FROM gym_workout_exercises WHERE workout_id = ?', [id]);
  await ctx.db.runAsync('DELETE FROM gym_workouts WHERE id = ?', [id]);
  await recordPast(ctx, date);
  changed(ctx, date);
}

/** A workout with no sets is discarded rather than counted. Returns whether it was saved. */
export async function finishWorkout(ctx: ModuleContext, id: number, at = new Date()): Promise<boolean> {
  const sets = await ctx.db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM gym_sets s JOIN gym_workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.workout_id = ?`,
    [id],
  );
  if (!sets?.n) {
    await deleteWorkout(ctx, id);
    return false;
  }
  await ctx.db.runAsync('UPDATE gym_workouts SET finished_at = ? WHERE id = ? AND finished_at IS NULL', [
    at.getTime(),
    id,
  ]);
  await ctx.settings.setState('snooze', null);
  const date = await workoutDate(ctx, id);
  // A real workout replaces a hand-marked "I went" for the same day.
  await ctx.db.runAsync(
    `DELETE FROM gym_workouts WHERE date = (SELECT date FROM gym_workouts WHERE id = ?) AND id <> ?
     AND finished_at IS NOT NULL AND ${NO_SETS}`,
    [id, id],
  );
  await dropOrphans(ctx);
  await recordPast(ctx, date);
  changed(ctx, date);
  return true;
}

export async function workoutDetail(ctx: ModuleContext, id: number): Promise<WorkoutDetail | null> {
  const workout = await getWorkout(ctx, id);
  if (!workout) return null;
  const rows = await ctx.db.getAllAsync<{ id: number; exercise_id: number; name: string; bodyweight: number }>(
    'SELECT * FROM gym_workout_exercises WHERE workout_id = ? ORDER BY position, id',
    [id],
  );
  const setsOf = (weId: number) =>
    ctx.db.getAllAsync<LoggedSet>(
      'SELECT id, weight, reps FROM gym_sets WHERE workout_exercise_id = ? ORDER BY ts, id',
      [weId],
    );
  const exercises: WorkoutExercise[] = [];
  for (const row of rows) {
    const history = await ctx.db.getAllAsync<LoggedSet>(
      `SELECT s.id, s.weight, s.reps FROM gym_sets s
       JOIN gym_workout_exercises we ON we.id = s.workout_exercise_id
       WHERE we.exercise_id = ? ORDER BY s.ts, s.id`,
      [row.exercise_id],
    );
    const bests = bestSetIds(history);
    const previous = await ctx.db.getFirstAsync<{ weId: number; date: string }>(
      `SELECT we.id AS weId, w.date FROM gym_workout_exercises we JOIN gym_workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ? AND w.finished_at IS NOT NULL AND w.started_at < ?
         AND EXISTS (SELECT 1 FROM gym_sets s WHERE s.workout_exercise_id = we.id)
       ORDER BY w.started_at DESC, we.id DESC LIMIT 1`,
      [row.exercise_id, workout.started_at],
    );
    exercises.push({
      id: row.id,
      exerciseId: row.exercise_id,
      name: row.name,
      bodyweight: row.bodyweight === 1,
      sets: (await setsOf(row.id)).map((s) => ({ ...s, best: bests.has(s.id) })),
      last: previous ? { date: previous.date, sets: await setsOf(previous.weId) } : null,
    });
  }
  return { ...workout, exercises };
}

export interface WorkoutSummary extends Workout {
  exercises: number;
  sets: number;
}

/** Finished workouts, newest first. */
export function recentWorkouts(ctx: ModuleContext, limit: number): Promise<WorkoutSummary[]> {
  return ctx.db.getAllAsync<WorkoutSummary>(
    `SELECT w.*, COUNT(DISTINCT s.workout_exercise_id) AS exercises, COUNT(s.id) AS sets
     FROM gym_workouts w
     LEFT JOIN gym_workout_exercises we ON we.workout_id = w.id
     LEFT JOIN gym_sets s ON s.workout_exercise_id = we.id
     WHERE w.finished_at IS NOT NULL
     GROUP BY w.id ORDER BY w.started_at DESC LIMIT ?`,
    [limit],
  );
}

/** Dates of the finished sessions in the Monday-to-Sunday week containing `day` (one per day). */
export async function weekSessions(ctx: ModuleContext, day: DateKey): Promise<DateKey[]> {
  const from = weekStart(day);
  const rows = await ctx.db.getAllAsync<{ date: string }>(
    'SELECT DISTINCT date FROM gym_workouts WHERE finished_at IS NOT NULL AND date BETWEEN ? AND ? ORDER BY date',
    [from, addDays(from, 6)],
  );
  return rows.map((r) => r.date);
}

export async function finishedOn(ctx: ModuleContext, date: DateKey): Promise<WorkoutSummary | null> {
  const row = await ctx.db.getFirstAsync<WorkoutSummary>(
    'SELECT * FROM gym_workouts WHERE date = ? AND finished_at IS NOT NULL ORDER BY id DESC LIMIT 1',
    [date],
  );
  return row ?? null;
}

/** Sets logged per day you went, from `from` onwards. Days marked by hand count with 0 sets. */
export async function gymDaySets(ctx: ModuleContext, from: DateKey): Promise<Map<DateKey, number>> {
  const rows = await ctx.db.getAllAsync<{ date: DateKey; sets: number }>(
    `SELECT w.date AS date, COUNT(s.id) AS sets
     FROM gym_workouts w
     LEFT JOIN gym_workout_exercises e ON e.workout_id = w.id
     LEFT JOIN gym_sets s ON s.workout_exercise_id = e.id
     WHERE w.finished_at IS NOT NULL AND w.date >= ?
     GROUP BY w.date`,
    [from],
  );
  return new Map(rows.map((r) => [r.date, r.sets]));
}

/** Marks a day as "went" without logging sets. Does nothing if that day already counts. */
export async function markWent(ctx: ModuleContext, date: DateKey) {
  const ts = fromDateKey(date).getTime() + 12 * 3_600_000;
  await ctx.db.runAsync(
    `INSERT INTO gym_workouts (date, started_at, finished_at, name)
     SELECT ?, ?, ?, 'Gym day'
     WHERE NOT EXISTS (SELECT 1 FROM gym_workouts WHERE date = ? AND finished_at IS NOT NULL)`,
    [date, ts, ts, date],
  );
  await recordPast(ctx, date);
  changed(ctx, date);
}

/** Undoes markWent. Workouts with sets are never touched. */
export async function unmarkWent(ctx: ModuleContext, date: DateKey) {
  await ctx.db.runAsync(
    `DELETE FROM gym_workouts WHERE date = ? AND finished_at IS NOT NULL AND ${NO_SETS}`,
    [date],
  );
  await dropOrphans(ctx);
  await recordPast(ctx, date);
  changed(ctx, date);
}

/** A workout left open for hours is finished at its last set, so new sets never land on an old day. */
export async function closeStaleWorkout(ctx: ModuleContext, now = new Date()) {
  const w = await activeWorkout(ctx);
  if (!w) return;
  const row = await ctx.db.getFirstAsync<{ last: number | null }>(
    'SELECT MAX(s.ts) AS last FROM gym_sets s JOIN gym_workout_exercises e ON e.id = s.workout_exercise_id WHERE e.workout_id = ?',
    [w.id],
  );
  const last = Math.max(w.started_at, row?.last ?? 0);
  if (now.getTime() - last > STALE_MS) await finishWorkout(ctx, w.id, new Date(last));
}
