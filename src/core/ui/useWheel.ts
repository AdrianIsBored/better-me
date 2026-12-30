import { useCallback, useEffect, useRef } from 'react';
import { cancelAnimation, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from './haptics';
import { nextIndex, positionOf, stepValue, valuesBetween, type WheelGrid } from './wheelMath';

/** How long to wait for the parent to accept a change before showing its value again. */
const ECHO_MS = 400;

interface WheelOptions extends WheelGrid {
  value: number;
  onChange: (value: number) => void;
}

/**
 * What the dial and the ruler share. The UI thread owns the position while a finger (or its momentum)
 * moves it and reports each click once. The `value` prop only moves the wheel when it is a real outside
 * change, not the parent handing back something this wheel just reported.
 */
export function useWheel({ value, onChange, min, max, step }: WheelOptions) {
  const start = positionOf(value, { min, max, step });
  /** Position in clicks, fractional while moving. */
  const position = useSharedValue(start);
  /** The current click. */
  const index = useSharedValue(Math.round(start));
  /** Where the last outside change put the wheel. */
  const rest = useSharedValue(start);
  /** True while the finger moves the wheel, false while it follows the prop. */
  const driving = useSharedValue(false);

  const latest = useRef({ value, onChange });
  const reported = useRef(value);
  const inFlight = useRef(new Set<number>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const moveTo = useCallback(
    (v: number) => {
      const p = positionOf(v, { min, max, step });
      reported.current = v;
      inFlight.current.clear();
      driving.set(false);
      rest.set(p);
      index.set(Math.round(p));
      position.set(withTiming(p, { duration: 260 }));
    },
    [min, max, step, driving, rest, index, position],
  );

  useEffect(() => {
    latest.current = { value, onChange };
  }, [value, onChange]);

  const grid = `${min}/${max}/${step}`;
  const lastGrid = useRef(grid);
  useEffect(() => {
    const sameGrid = lastGrid.current === grid;
    lastGrid.current = grid;
    if (sameGrid && Math.abs(value - reported.current) < step / 1000) {
      inFlight.current.clear(); // The parent has caught up.
      return;
    }
    // An older click arriving late: wait, the newer one is on its way.
    if (sameGrid && inFlight.current.has(value)) return;
    moveTo(value);
  }, [value, grid, step, moveTo]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const report = useCallback(
    (from: number, to: number) => {
      for (const v of valuesBetween(from, to, { min, max, step })) {
        reported.current = v;
        inFlight.current.add(v);
        haptics.tick();
        latest.current.onChange(v);
      }
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        // The parent refused or changed the value: show what it says.
        if (Math.abs(latest.current.value - reported.current) >= step / 1000) moveTo(latest.current.value);
        else inFlight.current.clear();
      }, ECHO_MS);
    },
    [min, max, step, moveTo],
  );

  useAnimatedReaction(
    () => position.get(),
    (p) => {
      if (!driving.get()) return;
      const from = index.get();
      const to = nextIndex(p, from, { min, max, step });
      if (to === from) return;
      index.set(to);
      scheduleOnRN(report, from, to);
    },
  );

  /** Worklet: the finger takes over from wherever the wheel is, stopping any momentum. */
  const grab = () => {
    'worklet';
    if (driving.get()) {
      cancelAnimation(position);
    } else {
      position.set(rest.get());
      driving.set(true);
    }
    return position.get();
  };

  /** One click from VoiceOver. The wheel follows once the parent accepts it. */
  const nudge = (direction: 1 | -1) => {
    const next = stepValue(value, direction, { min, max, step });
    if (next === value) return;
    haptics.tick();
    onChange(next);
  };

  return { position, index, grab, nudge };
}
