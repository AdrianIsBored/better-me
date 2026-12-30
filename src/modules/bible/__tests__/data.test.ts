import { coreMigrations } from '@/core/db/coreMigrations';
import { runMigrations } from '@/core/db/migrations';
import { EventBus } from '@/core/events';
import type { ModuleContext } from '@/core/module';
import { ProgressService } from '@/core/ProgressService';
import { computeDayWindow } from '@/core/schedule/dayWindow';
import { addDays, toDateKey } from '@/core/time';

import { createTestDb } from '../../../core/__tests__/sqljsDb';
import { READING_ORDER } from '../content/series';
import { allReads, bibleMigrations, markRead, readUrl, unmarkRead } from '../data';
import { readOn, storyFor } from '../logic';
import { requestBibleReminders } from '../notifications';

const NOW = new Date(2026, 11, 30, 7);
const today = toDateKey(NOW);
const yesterday = addDays(today, -1);
const YESTERDAY = new Date(2026, 11, 29, 12);
const [first, second] = READING_ORDER;

async function setup() {
  const db = await createTestDb();
  await runMigrations(db, 'core', coreMigrations);
  await runMigrations(db, 'bible', bibleMigrations);
  const events = new EventBus();
  const settings: Record<string, boolean | number> = { remindersEnabled: true, reminderOffsetMin: 90 };
  const changed = jest.fn();
  events.on('progress:changed', changed);
  const ctx = {
    db,
    progress: new ProgressService(db, events),
    settings: {
      all: () => settings,
      get: (key: string) => settings[key],
      getState: (_key: string, fallback: unknown) => fallback,
      setState: async () => undefined,
    },
  } as unknown as ModuleContext;
  return { ctx, settings, changed };
}

describe('taking back a read', () => {
  it('removes only that day and reports the change', async () => {
    const { ctx, changed } = await setup();
    await markRead(ctx, first.id, YESTERDAY);
    await markRead(ctx, first.id, NOW);
    changed.mockClear();
    await unmarkRead(ctx, first.id, today, NOW);
    expect((await allReads(ctx)).map((r) => r.date)).toEqual([yesterday]);
    expect(changed).toHaveBeenCalledWith({ moduleId: 'bible', dateKey: today });
    // Today's record is core's job.
    expect(await ctx.progress.history('bible', today, today)).toEqual([]);
  });

  it('updates an earlier day’s record once nothing is left, and never adds one', async () => {
    const { ctx } = await setup();
    const met = async () => (await ctx.progress.history('bible', yesterday, yesterday)).map((r) => r.met);
    await markRead(ctx, first.id, YESTERDAY);
    await unmarkRead(ctx, first.id, yesterday, NOW);
    expect(await met()).toEqual([]);

    await markRead(ctx, first.id, YESTERDAY);
    await markRead(ctx, second.id, YESTERDAY);
    await ctx.progress.record('bible', yesterday, 1, 1);
    await unmarkRead(ctx, first.id, yesterday, NOW);
    expect(await met()).toEqual([1]);
    await unmarkRead(ctx, second.id, yesterday, NOW);
    expect(await met()).toEqual([0]);
  });
});

describe('next up', () => {
  it('suggests today’s story until something is read', async () => {
    const { ctx } = await setup();
    const left = async () => !readOn(await allReads(ctx), today);
    expect(await left()).toBe(true);
    await markRead(ctx, second.id, NOW);
    expect(await left()).toBe(false);
    await unmarkRead(ctx, second.id, today, NOW);
    expect(await left()).toBe(true);
  });

  it('names the same story as the reminder', async () => {
    const { ctx } = await setup();
    await markRead(ctx, first.id, YESTERDAY);
    const window = computeDayWindow({ dateKey: today, wokeAt: null, defaultWake: '08:00', bedtime: '22:30' });
    const [reminder] = await requestBibleReminders({
      ...ctx,
      now: NOW,
      days: [{ dateKey: today, window }],
    } as unknown as Parameters<typeof requestBibleReminders>[0]);
    expect(reminder.data).toEqual({ url: readUrl(second.id) });
    expect(storyFor(READING_ORDER, await allReads(ctx), today).id).toBe(second.id);
  });
});
