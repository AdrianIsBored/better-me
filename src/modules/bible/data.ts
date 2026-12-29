import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import { toDateKey } from '@/core/time';

import type { ReadRecord } from './logic';

export const MODULE_ID = 'bible';
export const BIBLE_COLOR = '#A9744F';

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
