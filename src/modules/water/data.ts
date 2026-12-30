import type { Migration } from '@/core/db/types';
import type { ModuleContext } from '@/core/module';
import type { DayInfo } from '@/core/schedule/ScheduleService';
import { toDateKey, type DateKey } from '@/core/time';

import { computeTarget } from './logic';

declare module '@/core/events' {
  interface AppEvents {
    'water:logged': { ml: number; source: 'app' | 'notification' };
  }
}

export const MODULE_ID = 'water';

export const waterMigrations: Migration[] = [
  {
    version: 1,
    name: 'water entries',
    up: `
      CREATE TABLE water_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,          -- YYYY-MM-DD (local)
        ts INTEGER NOT NULL,         -- epoch ms
        ml INTEGER NOT NULL,
        source TEXT NOT NULL         -- 'app' | 'notification'
      );
      CREATE INDEX water_entries_date ON water_entries(date);
    `,
  },
];

export interface WaterEntry {
  id: number;
  date: string;
  ts: number;
  ml: number;
  source: string;
}

export async function addWater(ctx: ModuleContext, ml: number, source: 'app' | 'notification', at = new Date()) {
  const date = toDateKey(at);
  await ctx.db.runAsync('INSERT INTO water_entries (date, ts, ml, source) VALUES (?, ?, ?, ?)', [
    date,
    at.getTime(),
    Math.round(ml),
    source,
  ]);
  // Logging ends any snooze.
  await ctx.settings.setState('snoozeUntil', null);
  ctx.events.emit('water:logged', { ml, source });
  ctx.progress.changed(MODULE_ID, date);
}

export async function deleteWater(ctx: ModuleContext, id: number) {
  const row = await ctx.db.getFirstAsync<{ date: string }>('SELECT date FROM water_entries WHERE id = ?', [id]);
  await ctx.db.runAsync('DELETE FROM water_entries WHERE id = ?', [id]);
  if (!row) return;
  await ctx.progress.correct(MODULE_ID, row.date, (await totalFor(ctx, row.date)).total);
  ctx.progress.changed(MODULE_ID, row.date);
}

export async function undoLast(ctx: ModuleContext, date: DateKey) {
  const row = await ctx.db.getFirstAsync<{ id: number }>(
    'SELECT id FROM water_entries WHERE date = ? ORDER BY ts DESC LIMIT 1',
    [date],
  );
  if (row) await deleteWater(ctx, row.id);
}

export async function entriesFor(ctx: ModuleContext, date: DateKey): Promise<WaterEntry[]> {
  return ctx.db.getAllAsync<WaterEntry>('SELECT * FROM water_entries WHERE date = ? ORDER BY ts DESC', [date]);
}

export async function totalFor(ctx: ModuleContext, date: DateKey): Promise<{ total: number; lastTs: number | null }> {
  const r = await ctx.db.getFirstAsync<{ total: number | null; last: number | null }>(
    'SELECT SUM(ml) AS total, MAX(ts) AS last FROM water_entries WHERE date = ?',
    [date],
  );
  return { total: r?.total ?? 0, lastTs: r?.last ?? null };
}

export async function dailyTotals(ctx: ModuleContext, from: DateKey, to: DateKey) {
  return ctx.db.getAllAsync<{ date: string; total: number }>(
    'SELECT date, SUM(ml) AS total FROM water_entries WHERE date BETWEEN ? AND ? GROUP BY date ORDER BY date',
    [from, to],
  );
}

export function targetFor(ctx: ModuleContext, day: Pick<DayInfo, 'dayTypes'>): number {
  const s = ctx.settings.all();
  return computeTarget({
    mode: s.targetMode as 'auto' | 'manual',
    weightKg: ctx.core().weightKg,
    mlPerKg: s.mlPerKg as number,
    manualMl: s.manualTargetMl as number,
    dayTypes: day.dayTypes,
    extraOnTrainingMl: s.extraOnTrainingMl as number,
  });
}
