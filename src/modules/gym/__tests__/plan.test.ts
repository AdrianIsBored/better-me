import { mergeTicked, placesOf, planRows } from '../plan';

const s = (weight: number, reps: number) => ({ weight, reps });
const logged = (id: number, weight: number, reps: number) => ({ id, weight, reps });
const ids = (rows: { set?: { id: number } }[]) => rows.map((r) => r.set?.id);
const last = [s(40, 10), s(50, 8), s(60, 6)];

describe('planRows', () => {
  it('offers last time’s sets, and only logged ones without a last time', () => {
    expect(planRows(last, [])).toEqual(last.map((set) => ({ last: set })));
    expect(planRows([], [])).toEqual([]);
    expect(ids(planRows([], [logged(1, 20, 10)]))).toEqual([1]);
  });

  it('ticks the row with the same values, even out of order', () => {
    expect(ids(planRows(last, [logged(1, 50, 8)]))).toEqual([undefined, 1, undefined]);
  });

  it('puts a changed set in the first free row', () => {
    const same = [s(40, 10), s(40, 10)];
    expect(ids(planRows(same, [logged(1, 42.5, 10), logged(2, 40, 10)]))).toEqual([1, 2]);
  });

  it('keeps sets where they were logged from, whatever their values', () => {
    const sets = [logged(1, 62.5, 6), logged(2, 50, 8)];
    expect(ids(planRows(last, sets, new Map([[1, 2], [2, 0]])))).toEqual([2, undefined, 1]);
  });

  it('adds rows for more sets than last time', () => {
    const sets = [1, 2, 3].map((id) => logged(id, 40, 10));
    expect(ids(planRows([s(40, 10)], sets))).toEqual([1, 2, 3]);
    // Logged as an extra set: it leaves last time's row to do.
    expect(ids(planRows([s(40, 10)], [logged(9, 40, 10)], new Map([[9, 1]])))).toEqual([undefined, 9]);
  });

  it('frees only the row of a removed set', () => {
    const sets = [logged(1, 45, 10), logged(2, 45, 10)];
    const places = placesOf(planRows(last, sets));
    expect(ids(planRows(last, [sets[1]], places))).toEqual([undefined, 2, undefined]);
  });
});

describe('mergeTicked', () => {
  it('shows a tick at once and counts it once when it has been stored', () => {
    expect(mergeTicked([], [{ ...s(40, 10), place: 0 }], new Set())).toEqual([logged(-1, 40, 10)]);
    const saved = { ...s(40, 10), place: 0, id: 7 };
    expect(mergeTicked([], [saved], new Set())).toEqual([logged(7, 40, 10)]);
    expect(mergeTicked([logged(7, 40, 10)], [saved], new Set())).toEqual([logged(7, 40, 10)]);
  });

  it('hides removed sets before and after they are gone', () => {
    const saved = { ...s(40, 10), place: 0, id: 7 };
    expect(mergeTicked([logged(7, 40, 10)], [saved], new Set([7]))).toEqual([]);
    expect(mergeTicked([], [saved], new Set([7]))).toEqual([]);
  });
});
