/** Lines up last time's sets with what is logged today. Pure: only logged sets are ever stored. */
import type { SetValue } from './logic';

export interface PlanRow<S> {
  /** Last time's set in this place. Missing for sets beyond last time's. */
  last?: SetValue;
  /** Today's set. Missing while the row is still to do. */
  set?: S;
}

/**
 * One row per set of last time, then any extra ones. `places` says which row a set was logged from. Without it
 * (the screen was reopened) a set takes the first free row with the same weight and reps, or else the first free row.
 */
export function planRows<S extends SetValue & { id: number }>(
  last: readonly SetValue[],
  logged: readonly S[],
  places: ReadonlyMap<number, number> = new Map(),
): PlanRow<S>[] {
  const rows: PlanRow<S>[] = last.map((set) => ({ last: set }));
  const loose = new Set(logged);
  for (const set of logged) {
    const place = places.get(set.id);
    if (place === undefined || place >= rows.length || rows[place].set) continue;
    rows[place].set = set;
    loose.delete(set);
  }
  const extra: PlanRow<S>[] = [];
  for (const set of loose) {
    const beyond = (places.get(set.id) ?? -1) >= rows.length;
    const free = beyond ? [] : rows.filter((r) => !r.set);
    const row = free.find((r) => r.last?.weight === set.weight && r.last.reps === set.reps) ?? free[0];
    if (row) row.set = set;
    else extra.push({ set });
  }
  return [...rows, ...extra];
}

/** The row each set is in now, so removing or changing one doesn't move the others. */
export function placesOf(rows: readonly PlanRow<{ id: number }>[]): Map<number, number> {
  return new Map(rows.flatMap((r, i) => (r.set ? [[r.set.id, i] as const] : [])));
}

/** A set ticked on screen. It has no id until it is saved. */
export interface TickedSet extends SetValue {
  id?: number;
  place: number;
}

/**
 * The stored sets plus ticks that haven't been read back yet, minus removed ones, so a row changes on the tap itself.
 * Sets still being saved get a negative id.
 */
export function mergeTicked<S extends SetValue & { id: number }>(
  stored: readonly S[],
  ticked: readonly TickedSet[],
  removed: ReadonlySet<number>,
): (S | (SetValue & { id: number }))[] {
  const known = new Set(stored.map((s) => s.id));
  const fresh = ticked.flatMap(({ id, weight, reps }, i) =>
    id !== undefined && known.has(id) ? [] : [{ id: id ?? -1 - i, weight, reps }],
  );
  return [...stored, ...fresh].filter((s) => !removed.has(s.id));
}
