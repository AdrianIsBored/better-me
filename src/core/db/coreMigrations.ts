import type { Migration } from './types';

/** Tables owned by core. Add new migrations at the end; never edit shipped ones. */
export const coreMigrations: Migration[] = [
  {
    version: 1,
    name: 'core tables',
    up: `
      CREATE TABLE settings (
        namespace TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,           -- JSON
        PRIMARY KEY (namespace, key)
      );

      CREATE TABLE module_state (
        module_id TEXT PRIMARY KEY,
        enabled INTEGER NOT NULL
      );

      -- One row per day: when you tapped "I'm up", optional bedtime, manual day types.
      CREATE TABLE day_log (
        date TEXT PRIMARY KEY,         -- YYYY-MM-DD
        woke_at INTEGER,               -- epoch ms
        slept_at INTEGER,              -- epoch ms
        day_types TEXT                 -- JSON string[] manual override, NULL = use rules
      );

      -- Recurring rules any module can own: day types ("training") and time blocks.
      CREATE TABLE schedule_rules (
        id TEXT PRIMARY KEY,
        owner TEXT NOT NULL,           -- 'core' / 'user' / module id
        kind TEXT NOT NULL,            -- 'dayType' | 'block'
        label TEXT NOT NULL,
        rule TEXT NOT NULL,            -- JSON RecurrenceRule
        start_time TEXT,               -- HH:MM for blocks
        end_time TEXT,
        payload TEXT,                  -- JSON, owner-specific
        created_at INTEGER NOT NULL
      );

      CREATE TABLE daily_progress (
        date TEXT NOT NULL,
        module_id TEXT NOT NULL,
        value REAL NOT NULL,
        target REAL NOT NULL,
        met INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (date, module_id)
      );

      -- What the scheduler last handed to iOS (for diffing and the debug screen).
      CREATE TABLE scheduled_notifications (
        key TEXT PRIMARY KEY,
        module_id TEXT NOT NULL,
        os_id TEXT NOT NULL,
        fire_at INTEGER NOT NULL,
        fingerprint TEXT NOT NULL
      );

      -- Notification responses already processed (so an action is never applied twice).
      CREATE TABLE handled_responses (
        id TEXT PRIMARY KEY,
        handled_at INTEGER NOT NULL
      );
    `,
  },
];

/** Core tables included in backups (scheduled_notifications/handled_responses are device state). */
export const CORE_BACKUP_TABLES = ['settings', 'module_state', 'day_log', 'schedule_rules', 'daily_progress'];
