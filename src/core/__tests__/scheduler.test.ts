import { coreMigrations } from '../db/coreMigrations';
import { runMigrations } from '../db/migrations';
import { NotificationScheduler, type NotificationOS } from '../notifications/NotificationScheduler';
import { isInQuietHours, planNotifications } from '../notifications/planner';
import { Priority, type NotificationCandidate } from '../notifications/types';
import { createTestDb } from './sqljsDb';

const now = new Date(2026, 11, 21, 9, 0); // Mon 09:00
const at = (dayOffset: number, h: number, m = 0) => new Date(2026, 11, 21 + dayOffset, h, m);
const c = (key: string, fireAt: Date, priority: number = Priority.normal): NotificationCandidate => ({
  key,
  moduleId: 'test',
  fireAt,
  title: key,
  body: '',
  priority,
});
const opts = { now, horizonEnd: at(3, 9), quietStart: '22:30', quietEnd: '07:00' };

describe('quiet hours', () => {
  it('handles windows that cross midnight', () => {
    expect(isInQuietHours(at(0, 23), '22:30', '07:00')).toBe(true);
    expect(isInQuietHours(at(0, 6, 59), '22:30', '07:00')).toBe(true);
    expect(isInQuietHours(at(0, 7), '22:30', '07:00')).toBe(false);
    expect(isInQuietHours(at(0, 13), '12:00', '14:00')).toBe(true);
    expect(isInQuietHours(at(0, 13), '10:00', '10:00')).toBe(false);
  });
});

describe('planNotifications (rolling window)', () => {
  it('drops past, beyond-horizon and quiet-hour reminders, and dedupes keys', () => {
    const out = planNotifications(
      [
        c('past', at(0, 8)),
        c('ok', at(0, 10)),
        c('ok', at(0, 11)), // duplicate key
        c('quiet', at(0, 23)),
        c('far', at(4, 10)),
      ],
      opts,
    );
    expect(out.map((x) => x.key)).toEqual(['ok']);
  });

  it('lets important reminders through quiet hours only when asked', () => {
    const urgent = { ...c('urgent', at(0, 23)), ignoreQuietHours: true };
    expect(planNotifications([urgent], opts)).toHaveLength(1);
  });

  it('fills the nearest day first when over capacity, then by priority', () => {
    const many: NotificationCandidate[] = [];
    for (let d = 0; d < 3; d++) for (let h = 10; h < 22; h++) many.push(c(`d${d}h${h}`, at(d, h), Priority.low));
    many.push(c('tomorrow-high', at(1, 9, 30), Priority.high));
    const out = planNotifications(many, { ...opts, capacity: 15 });
    expect(out).toHaveLength(15);
    // All 12 of today's are kept (nearest bucket), then the high-priority one tomorrow wins.
    expect(out.filter((x) => x.key.startsWith('d0'))).toHaveLength(12);
    expect(out.map((x) => x.key)).toContain('tomorrow-high');
    // Result is chronological.
    expect([...out].sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())).toEqual(out);
  });

  it('never exceeds the iOS limit', () => {
    const many = Array.from({ length: 200 }, (_, i) => c(`k${i}`, new Date(now.getTime() + (i + 1) * 15 * 60_000)));
    expect(planNotifications(many, { ...opts, quietStart: '00:00', quietEnd: '00:00' }).length).toBe(60);
  });
});

function fakeOS() {
  const pending = new Map<string, Record<string, unknown>>();
  const os: NotificationOS & { pending: typeof pending; scheduledCalls: number } = {
    pending,
    scheduledCalls: 0,
    async getPending() {
      return [...pending].map(([id, data]) => ({ id, data }));
    },
    async schedule(cand, extra) {
      os.scheduledCalls++;
      pending.set(cand.key, { ...extra });
      return cand.key;
    },
    async cancel(id) {
      pending.delete(id);
    },
    async setCategories() {},
  };
  return os;
}

describe('NotificationScheduler', () => {
  it('schedules, keeps unchanged reminders, and replaces changed ones', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'core', coreMigrations);
    const os = fakeOS();
    let cands = [c('a', at(0, 10)), c('b', at(0, 11))];
    const s = new NotificationScheduler({
      db,
      os,
      now: () => now,
      sources: () => [{ moduleId: 'test', request: async () => cands }],
      quietHours: () => ({ quietStart: '22:30', quietEnd: '07:00' }),
    });

    let r = await s.refresh();
    expect(r).toMatchObject({ planned: 2, added: 2, cancelled: 0 });
    expect([...os.pending.keys()].sort()).toEqual(['a', 'b']);

    // Same plan → nothing touched.
    r = await s.refresh();
    expect(r).toMatchObject({ added: 0, cancelled: 0, kept: 2 });

    // 'a' no longer wanted (e.g. water logged), 'b' text changed, 'c' new.
    cands = [{ ...c('b', at(0, 11)), body: 'changed' }, c('c', at(0, 12))];
    r = await s.refresh();
    expect(r).toMatchObject({ added: 2, cancelled: 2, kept: 0 });
    expect([...os.pending.keys()].sort()).toEqual(['b', 'c']);

    const mirrored = await db.getAllAsync<{ key: string }>('SELECT key FROM scheduled_notifications ORDER BY key', []);
    expect(mirrored.map((m) => m.key)).toEqual(['b', 'c']);
  });

  it('leaves notifications it did not create alone', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'core', coreMigrations);
    const os = fakeOS();
    os.pending.set('foreign', {});
    const s = new NotificationScheduler({
      db,
      os,
      now: () => now,
      sources: () => [],
      quietHours: () => ({ quietStart: '22:30', quietEnd: '07:00' }),
    });
    await s.refresh();
    expect(os.pending.has('foreign')).toBe(true);
  });

  it('keeps working when one module throws', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'core', coreMigrations);
    const os = fakeOS();
    const s = new NotificationScheduler({
      db,
      os,
      now: () => now,
      sources: () => [
        { moduleId: 'broken', request: async () => Promise.reject(new Error('boom')) },
        { moduleId: 'fine', request: async () => [c('x', at(0, 10))] },
      ],
      quietHours: () => ({ quietStart: '22:30', quietEnd: '07:00' }),
    });
    const r = await s.refresh();
    expect(r.planned).toBe(1);
    expect(r.errors[0]).toMatch(/broken/);
  });

  it('handles each notification response only once', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'core', coreMigrations);
    const s = new NotificationScheduler({
      db,
      os: fakeOS(),
      sources: () => [],
      quietHours: () => ({ quietStart: '22:30', quietEnd: '07:00' }),
    });
    expect(await s.claimResponse('n1|log_a')).toBe(true);
    expect(await s.claimResponse('n1|log_a')).toBe(false);
    expect(await s.claimResponse('n1|log_b')).toBe(true);
  });
});
