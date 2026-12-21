import type { SqlDb } from '../db/types';
import type { EventBus } from '../events';
import type { SettingsStore } from '../settings';
import { toDateKey, type DateKey } from '../time';
import { computeDayWindow, type DayWindow } from './dayWindow';
import { occursOn, type RecurrenceRule } from './recurrence';

export interface ScheduleRule {
  id: string;
  owner: string;
  kind: 'dayType' | 'block';
  /** For dayType: the type name, e.g. "training". For block: a display label. */
  label: string;
  rule: RecurrenceRule;
  startTime?: string | null;
  endTime?: string | null;
  payload?: unknown;
}

export interface TimeBlock {
  ruleId: string;
  owner: string;
  label: string;
  startTime: string;
  endTime: string;
  payload?: unknown;
}

export interface DayInfo {
  dateKey: DateKey;
  window: DayWindow;
  /** e.g. ["training"]. Modules adjust targets based on these. */
  dayTypes: string[];
  blocks: TimeBlock[];
  awakeTapped: boolean;
}

interface RuleRow {
  id: string;
  owner: string;
  kind: 'dayType' | 'block';
  label: string;
  rule: string;
  start_time: string | null;
  end_time: string | null;
  payload: string | null;
}

/**
 * Shared calendar: waking windows, day types and time blocks.
 * Any module can read it; modules write only rules they own.
 */
export class ScheduleService {
  private rulesCache: ScheduleRule[] | null = null;

  constructor(
    private db: SqlDb,
    private events: EventBus,
    private settings: SettingsStore,
  ) {
    events.on('backup:imported', () => (this.rulesCache = null));
  }

  async rules(): Promise<ScheduleRule[]> {
    if (this.rulesCache) return this.rulesCache;
    const rows = await this.db.getAllAsync<RuleRow>('SELECT * FROM schedule_rules ORDER BY created_at', []);
    this.rulesCache = rows.map((r) => ({
      id: r.id,
      owner: r.owner,
      kind: r.kind,
      label: r.label,
      rule: JSON.parse(r.rule) as RecurrenceRule,
      startTime: r.start_time,
      endTime: r.end_time,
      payload: r.payload ? JSON.parse(r.payload) : undefined,
    }));
    return this.rulesCache;
  }

  async upsertRule(rule: ScheduleRule): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO schedule_rules (id, owner, kind, label, rule, start_time, end_time, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET owner=excluded.owner, kind=excluded.kind, label=excluded.label,
         rule=excluded.rule, start_time=excluded.start_time, end_time=excluded.end_time, payload=excluded.payload`,
      [
        rule.id,
        rule.owner,
        rule.kind,
        rule.label,
        JSON.stringify(rule.rule),
        rule.startTime ?? null,
        rule.endTime ?? null,
        rule.payload === undefined ? null : JSON.stringify(rule.payload),
        Date.now(),
      ],
    );
    this.rulesCache = null;
    this.events.emit('schedule:changed', {});
  }

  async removeRule(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM schedule_rules WHERE id = ?', [id]);
    this.rulesCache = null;
    this.events.emit('schedule:changed', {});
  }

  async getDayInfo(dateKey: DateKey): Promise<DayInfo> {
    const log = await this.db.getFirstAsync<{ woke_at: number | null; day_types: string | null }>(
      'SELECT woke_at, day_types FROM day_log WHERE date = ?',
      [dateKey],
    );
    const core = this.settings.core();
    const window = computeDayWindow({
      dateKey,
      wokeAt: log?.woke_at ?? null,
      defaultWake: core.defaultWakeTime,
      bedtime: core.bedtime,
    });
    const rules = (await this.rules()).filter((r) => occursOn(r.rule, dateKey));
    const dayTypes = log?.day_types
      ? (JSON.parse(log.day_types) as string[])
      : [...new Set(rules.filter((r) => r.kind === 'dayType').map((r) => r.label))];
    const blocks: TimeBlock[] = rules
      .filter((r) => r.kind === 'block' && r.startTime && r.endTime)
      .map((r) => ({
        ruleId: r.id,
        owner: r.owner,
        label: r.label,
        startTime: r.startTime!,
        endTime: r.endTime!,
        payload: r.payload,
      }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return { dateKey, window, dayTypes, blocks, awakeTapped: window.source === 'tapped' };
  }

  /** "I'm up": starts today's waking window now. */
  async markAwake(at: Date = new Date()): Promise<void> {
    const dateKey = toDateKey(at);
    await this.db.runAsync(
      `INSERT INTO day_log (date, woke_at) VALUES (?, ?)
       ON CONFLICT(date) DO UPDATE SET woke_at = excluded.woke_at`,
      [dateKey, at.getTime()],
    );
    this.events.emit('day:awake', { dateKey, at: at.getTime() });
    this.events.emit('schedule:changed', { dateKey });
  }

  async clearAwake(dateKey: DateKey): Promise<void> {
    await this.db.runAsync('UPDATE day_log SET woke_at = NULL WHERE date = ?', [dateKey]);
    this.events.emit('schedule:changed', { dateKey });
  }

  /** Manually set (or with null, reset to rules) the day types for one day. */
  async setDayTypes(dateKey: DateKey, types: string[] | null): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO day_log (date, day_types) VALUES (?, ?)
       ON CONFLICT(date) DO UPDATE SET day_types = excluded.day_types`,
      [dateKey, types ? JSON.stringify(types) : null],
    );
    this.events.emit('schedule:changed', { dateKey });
  }
}
