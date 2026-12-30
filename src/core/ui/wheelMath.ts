/** Pure wheel maths (unit-tested). Marked as worklets so gestures can use them on the UI thread. */

/** A range of evenly spaced clicks. A "position" counts clicks from `min` and may be fractional mid-turn. */
export interface WheelGrid {
  min: number;
  max: number;
  step: number;
}

const TAU = Math.PI * 2;
/** Past the halfway point on purpose, so resting between two clicks doesn't flicker back and forth. */
const DETENT = 0.6;

function decimals(n: number): number {
  'worklet';
  let d = 0;
  let scaled = Math.abs(n);
  while (d < 6 && Math.abs(scaled - Math.round(scaled)) > 1e-6) {
    scaled *= 10;
    d++;
  }
  return d;
}

export function clamp(n: number, lo: number, hi: number): number {
  'worklet';
  return Math.min(hi, Math.max(lo, n));
}

/** Index of the last click that still fits inside the range. */
export function maxIndex(g: WheelGrid): number {
  'worklet';
  return Math.max(0, Math.floor((g.max - g.min) / g.step + 1e-6));
}

/** Where a value sits, in clicks. Values between clicks keep their fraction. */
export function positionOf(value: number, g: WheelGrid): number {
  'worklet';
  const p = clamp((value - g.min) / g.step, 0, maxIndex(g));
  const whole = Math.round(p);
  return Math.abs(p - whole) < 1e-6 ? whole : p;
}

/** The exact value of a click. Multiplies instead of adding up, so 0.1 and 2.5 steps never drift. */
export function valueAt(index: number, g: WheelGrid): number {
  'worklet';
  const i = clamp(Math.round(index), 0, maxIndex(g));
  return Number((g.min + i * g.step).toFixed(Math.max(decimals(g.min), decimals(g.step))));
}

/** The next click up (+1) or down (−1). A value between clicks moves to its neighbour; one past the end stays put. */
export function stepValue(value: number, direction: 1 | -1, g: WheelGrid): number {
  'worklet';
  const p = positionOf(value, g);
  const next = valueAt(direction > 0 ? Math.floor(p) + 1 : Math.ceil(p) - 1, g);
  return (next - value) * direction > 0 ? next : value;
}

/** Which click is current after moving to `position`. */
export function nextIndex(position: number, current: number, g: WheelGrid): number {
  'worklet';
  if (Math.abs(position - current) <= DETENT) return current;
  return clamp(Math.round(position), 0, maxIndex(g));
}

/** Every value passed going from one click to another, in order, without the starting one. */
export function valuesBetween(from: number, to: number, g: WheelGrid): number[] {
  const dir = to > from ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) }, (_, k) => valueAt(from + dir * (k + 1), g));
}

/** Shortest turn between two finger angles, in radians: clockwise is positive, crossing 12 o'clock is smooth. */
export function angleDelta(from: number, to: number): number {
  'worklet';
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d <= -Math.PI) d += TAU;
  return d;
}

/** Whether a touch lands on the ring of a round dial, given its square frame. */
export function isOnRing(x: number, y: number, size: number, band: number): boolean {
  'worklet';
  const r = Math.hypot(x - size / 2, y - size / 2);
  return r <= size / 2 && r >= size / 2 - band;
}

/** Where a flick comes to rest, and how long it takes to glide there (starts at the finger's speed). */
export function flick(position: number, velocity: number, current: number, g: WheelGrid): { index: number; duration: number } {
  'worklet';
  const index = nextIndex(clamp(position + velocity * 0.25, 0, maxIndex(g)), current, g);
  const speed = Math.abs(velocity);
  // Cubic ease-out starts at 3 × distance / duration.
  const ms = speed > 0.01 ? (3000 * Math.abs(index - position)) / speed : 0;
  return { index, duration: clamp(ms, 140, 1100) };
}
