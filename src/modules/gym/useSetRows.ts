import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { ModuleContext } from '@/core/module';

import { addSet, deleteSet, updateSet, type WorkoutExercise } from './data';
import type { SetValue } from './logic';
import { mergeTicked, placesOf, planRows, type TickedSet } from './plan';

/** A second tap this soon is a double tap: it neither logs again nor takes the set back. */
const SETTLE_MS = 600;

const failed = () => Alert.alert('Couldn’t save', 'Please try again.');

/** An exercise's rows, updated on the tap itself instead of after the database has been read again. */
export function useSetRows(ctx: ModuleContext, exercise: WorkoutExercise, last: readonly SetValue[]) {
  const [ticked, setTicked] = useState<TickedSet[]>([]);
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());
  const [kept, setKept] = useState<ReadonlyMap<number, number>>(new Map());
  const taps = useRef(new Map<string, number>());

  const logged = mergeTicked(exercise.sets, ticked, removed);
  const places = new Map([...kept, ...ticked.map((s, i) => [s.id ?? -1 - i, s.place] as const)]);
  const rows = planRows(last, logged, places);

  const isDoubleTap = (what: string) => {
    const now = Date.now();
    if (now - (taps.current.get(what) ?? 0) < SETTLE_MS) return true;
    taps.current.set(what, now);
    return false;
  };

  const log = (place: number, { weight, reps }: SetValue) => {
    const tick: TickedSet = { place, weight, reps };
    setTicked((now) => [...now, tick]);
    addSet(ctx, exercise.id, { weight, reps }).then(
      (id) => setTicked((now) => now.map((s) => (s === tick ? { ...s, id } : s))),
      () => {
        setTicked((now) => now.filter((s) => s !== tick));
        failed();
      },
    );
  };

  const remove = (id: number) => {
    setKept(placesOf(rows));
    setRemoved((now) => new Set(now).add(id));
    deleteSet(ctx, id).catch(() => {
      setRemoved((now) => new Set([...now].filter((x) => x !== id)));
      failed();
    });
  };

  const change = (id: number, set: SetValue) => {
    setKept(placesOf(rows));
    return updateSet(ctx, id, set).catch(failed);
  };

  return { rows, logged, isDoubleTap, log, remove, change };
}
