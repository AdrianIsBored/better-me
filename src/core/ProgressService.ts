import type { SqlDb } from './db/types';
import type { EventBus } from './events';
import { computeStreak, overallMetDays, type Streak } from './streaks';
import type { DateKey } from './time';

/** Stores each module's daily value vs target; streaks are derived from it. */
export class ProgressService {
  constructor(
    private db: SqlDb,
    private events: EventBus,
  ) {}

  async record(moduleId: string, date: DateKey, value: number, target: number): Promise<void> {
    const met = target > 0 && value >= target ? 1 : 0;
    await this.db.runAsync(
      `INSERT INTO daily_progress (date, module_id, value, target, met, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(date, module_id) DO UPDATE SET value=excluded.value, target=excluded.target, met=excluded.met, updated_at=excluded.updated_at`,
      [date, moduleId, value, target, met, Date.now()],
    );
  }

  /** The module has no goal that day after all (e.g. "Not today" at the gym): forget it, so it can't break a streak. */
  async clear(moduleId: string, date: DateKey): Promise<void> {
    await this.db.runAsync('DELETE FROM daily_progress WHERE module_id = ? AND date = ?', [moduleId, date]);
  }

  async streak(moduleId: string, today: DateKey): Promise<Streak> {
    const rows = await this.db.getAllAsync<{ date: string }>(
      'SELECT date FROM daily_progress WHERE module_id = ? AND met = 1',
      [moduleId],
    );
    return computeStreak(
      rows.map((r) => r.date),
      today,
    );
  }

  async overallStreak(moduleIds: string[], today: DateKey): Promise<Streak> {
    if (moduleIds.length === 0) return { current: 0, best: 0, todayMet: false };
    const rows = await this.db.getAllAsync<{ date: string; module_id: string; met: number }>(
      'SELECT date, module_id, met FROM daily_progress',
      [],
    );
    return computeStreak(overallMetDays(rows, moduleIds), today);
  }

  async history(moduleId: string, from: DateKey, to: DateKey) {
    return this.db.getAllAsync<{ date: string; value: number; target: number; met: number }>(
      'SELECT date, value, target, met FROM daily_progress WHERE module_id = ? AND date BETWEEN ? AND ? ORDER BY date',
      [moduleId, from, to],
    );
  }

  /** Call after any change to a module's data so Today/widgets refresh. */
  changed(moduleId: string, dateKey: DateKey) {
    this.events.emit('progress:changed', { moduleId, dateKey });
  }
}
