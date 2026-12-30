import {
  angleDelta,
  flick,
  isOnRing,
  maxIndex,
  nextIndex,
  positionOf,
  stepValue,
  valueAt,
  valuesBetween,
  type WheelGrid,
} from '@/core/ui/wheelMath';

const water: WheelGrid = { min: 0, max: 2000, step: 50 };
const weight: WheelGrid = { min: 0, max: 500, step: 2.5 };
const fine: WheelGrid = { min: 0, max: 10, step: 0.1 };

describe('grid', () => {
  it('has no float drift over a whole range', () => {
    for (const g of [weight, fine, { min: 0.5, max: 3, step: 0.25 }]) {
      for (let i = 0; i <= maxIndex(g); i++) {
        const v = valueAt(i, g);
        expect(String(v).length).toBeLessThanOrEqual(6);
        expect(positionOf(v, g)).toBe(i);
      }
    }
    expect(valueAt(3, fine)).toBe(0.3);
    expect(maxIndex(fine)).toBe(100);
  });

  it('stays inside a range that is not a whole number of steps', () => {
    const g = { min: 10, max: 34, step: 5 };
    expect(maxIndex(g)).toBe(4);
    expect(valueAt(99, g)).toBe(30);
    expect(valueAt(-3, g)).toBe(10);
    expect(positionOf(500, g)).toBe(4);
  });

  it('steps by one click and clamps at the ends', () => {
    expect(stepValue(100, 1, weight)).toBe(102.5);
    expect(stepValue(0, -1, weight)).toBe(0);
    expect(stepValue(500, 1, weight)).toBe(500);
    expect(stepValue(700, 1, weight)).toBe(700);
    expect(stepValue(700, -1, weight)).toBe(497.5);
    expect(stepValue(61, 1, weight)).toBe(62.5);
    expect(stepValue(61, -1, weight)).toBe(60);
  });

  it('lists every value passed, in order, both ways', () => {
    expect(valuesBetween(0, 3, water)).toEqual([50, 100, 150]);
    expect(valuesBetween(3, 1, water)).toEqual([100, 50]);
    expect(valuesBetween(2, 2, water)).toEqual([]);
  });
});

describe('clicks', () => {
  it('does not flicker around the halfway point', () => {
    expect(nextIndex(4.55, 4, water)).toBe(4);
    expect(nextIndex(4.65, 4, water)).toBe(5);
    expect(nextIndex(4.45, 5, water)).toBe(5);
    expect(nextIndex(4.35, 5, water)).toBe(4);
  });

  it('reaches both ends', () => {
    expect(nextIndex(0, 1, water)).toBe(0);
    expect(nextIndex(40, 39, water)).toBe(40);
  });
});

describe('dial', () => {
  const rad = (deg: number) => (deg * Math.PI) / 180;

  it('crosses any angle without a jump', () => {
    expect(angleDelta(rad(170), rad(-170))).toBeCloseTo(rad(20));
    expect(angleDelta(rad(-170), rad(170))).toBeCloseTo(rad(-20));
    expect(angleDelta(rad(-95), rad(-85))).toBeCloseTo(rad(10));
  });

  it('adds up several turns', () => {
    let total = 0;
    let last = -90;
    for (let deg = -90; deg <= -90 + 900; deg += 15) {
      const a = Math.atan2(Math.sin(rad(deg)), Math.cos(rad(deg)));
      total += angleDelta(Math.atan2(Math.sin(rad(last)), Math.cos(rad(last))), a);
      last = deg;
    }
    expect(total).toBeCloseTo(rad(900));
  });

  it('only accepts touches on the ring', () => {
    expect(isOnRing(120, 10, 240, 50)).toBe(true);
    expect(isOnRing(120, 120, 240, 50)).toBe(false);
    expect(isOnRing(4, 4, 240, 50)).toBe(false);
  });
});

describe('flick', () => {
  it('stays on the current click when released still', () => {
    expect(flick(4.4, 0, 4, water).index).toBe(4);
    expect(flick(4.55, 0, 4, water).index).toBe(4);
  });

  it('glides in the flick direction, lands on a click and stops at the ends', () => {
    const f = flick(10, 40, 10, weight);
    expect(f.index).toBe(20);
    expect(f.duration).toBeCloseTo(750);
    expect(flick(195, 400, 195, weight).index).toBe(200);
    expect(flick(3, -400, 3, weight).index).toBe(0);
  });
});
