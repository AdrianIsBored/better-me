import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import { toDateKey, type DateKey } from '@/core/time';

import { readOn, type ReadRecord } from './logic';

export const MODULE_ID = 'bible';
export const BIBLE_COLOR = '#A9744F';

export const readUrl = (storyId: string) => `/m/${MODULE_ID}/read?story=${storyId}`;

export const bibleMigrations: Migration[] = [
  {
    version: 1,
    name: 'bible reads and notes',
    up: `
      CREATE TABLE bible_reads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        story_id TEXT NOT NULL,
        date TEXT NOT NULL,          -- YYYY-MM-DD (local)
        ts INTEGER NOT NULL          -- epoch ms
      );
      CREATE INDEX bible_reads_date ON bible_reads(date);
      CREATE TABLE bible_notes (
        story_id TEXT PRIMARY KEY,
        note TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `,
  },
];

export async function allReads(ctx: ModuleContext): Promise<ReadRecord[]> {
  return ctx.db.getAllAsync<ReadRecord>('SELECT story_id AS storyId, date, ts FROM bible_reads ORDER BY ts', []);
}

/** Records a read. Marking the same story twice on one day does nothing. */
export async function markRead(ctx: ModuleContext, storyId: string, at = new Date()) {
  const date = toDateKey(at);
  const existing = await ctx.db.getFirstAsync<{ id: number }>(
    'SELECT id FROM bible_reads WHERE story_id = ? AND date = ?',
    [storyId, date],
  );
  if (existing) return;
  await ctx.db.runAsync('INSERT INTO bible_reads (story_id, date, ts) VALUES (?, ?, ?)', [storyId, date, at.getTime()]);
  await ctx.settings.setState('snoozeUntil', null);
  ctx.progress.changed(MODULE_ID, date);
}

/** Takes back the read of a story on one day; reads on other days stay. */
export async function unmarkRead(ctx: ModuleContext, storyId: string, date: DateKey, now = new Date()) {
  await ctx.db.runAsync('DELETE FROM bible_reads WHERE story_id = ? AND date = ?', [storyId, date]);
  // Core only records today, so an earlier day's record (if reading counted then) is updated here.
  if (date < toDateKey(now)) {
    const [row] = await ctx.progress.history(MODULE_ID, date, date);
    if (row) await ctx.progress.record(MODULE_ID, date, readOn(await allReads(ctx), date) ? 1 : 0, row.target);
  }
  ctx.progress.changed(MODULE_ID, date);
}

export async function noteFor(ctx: ModuleContext, storyId: string): Promise<string> {
  const row = await ctx.db.getFirstAsync<{ note: string }>('SELECT note FROM bible_notes WHERE story_id = ?', [storyId]);
  return row?.note ?? '';
}

/** Saves a private note; an empty note deletes it. */
export async function saveNote(ctx: ModuleContext, storyId: string, note: string) {
  if (note.trim() === '') {
    await ctx.db.runAsync('DELETE FROM bible_notes WHERE story_id = ?', [storyId]);
  } else {
    await ctx.db.runAsync(
      `INSERT INTO bible_notes (story_id, note, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(story_id) DO UPDATE SET note=excluded.note, updated_at=excluded.updated_at`,
      [storyId, note, Date.now()],
    );
  }
  ctx.progress.changed(MODULE_ID, toDateKey(new Date()));
}
