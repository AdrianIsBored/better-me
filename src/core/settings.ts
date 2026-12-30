import type { SqlDb } from './db/types';
import type { EventBus } from './events';
import { coerce, type SettingField, type SettingValue, type SettingsValues } from './settingsSchema';

/** Global settings shared by every module (namespace "core"). */
const DAY = 'You & your day';
const REMINDERS = 'Reminders';
export const coreSettingsSchema: SettingField[] = [
  { key: 'weightKg', section: DAY, type: 'number', label: 'Body weight', unit: 'kg', default: 53, min: 30, max: 250, step: 1,
    help: 'Sets your water and protein goals.' },
  { key: 'defaultWakeTime', section: DAY, type: 'time', label: 'Usual wake time', default: '08:00',
    help: 'Used until you tap \u201cI\u2019m up\u201d.' },
  { key: 'bedtime', section: DAY, type: 'time', label: 'Bedtime', default: '22:30' },
  { key: 'intensity', section: REMINDERS, type: 'select', label: 'Style', default: 'persistent',
    options: [
      { label: 'Gentle', value: 'gentle' },
      { label: 'Balanced', value: 'balanced' },
      { label: 'Persistent', value: 'persistent' },
    ] },
  { key: 'quietStart', section: REMINDERS, type: 'time', label: 'Quiet from', default: '22:30' },
  { key: 'quietEnd', section: REMINDERS, type: 'time', label: 'Quiet until', default: '07:00' },
  { key: 'morningPrompt', section: REMINDERS, type: 'boolean', label: 'Ask if I\u2019m up', default: true,
    help: 'At your usual wake time.' },
  { key: 'actionsOpenApp', section: REMINDERS, type: 'boolean', label: 'Buttons open the app', default: false,
    help: 'Turn on if reminder buttons don\u2019t save.' },
];

export type Intensity = 'gentle' | 'balanced' | 'persistent';

export interface CoreSettings {
  weightKg: number;
  defaultWakeTime: string;
  bedtime: string;
  quietStart: string;
  quietEnd: string;
  intensity: Intensity;
  morningPrompt: boolean;
  actionsOpenApp: boolean;
}

export class SettingsStore {
  private cache = new Map<string, Map<string, unknown>>();
  private schemas = new Map<string, SettingField[]>();

  constructor(
    private db: SqlDb,
    private events: EventBus,
  ) {}

  registerSchema(namespace: string, fields: SettingField[]) {
    this.schemas.set(namespace, fields);
  }

  schema(namespace: string): SettingField[] {
    return this.schemas.get(namespace) ?? [];
  }

  async load(): Promise<void> {
    this.cache.clear();
    const rows = await this.db.getAllAsync<{ namespace: string; key: string; value: string }>(
      'SELECT namespace, key, value FROM settings',
      [],
    );
    for (const r of rows) {
      let v: unknown;
      try {
        v = JSON.parse(r.value);
      } catch {
        continue;
      }
      const ns = this.cache.get(r.namespace) ?? new Map();
      ns.set(r.key, v);
      this.cache.set(r.namespace, ns);
    }
  }

  /** Raw get for values without a schema (internal state like "snoozeUntil"). */
  getRaw<T>(namespace: string, key: string, fallback: T): T {
    const v = this.cache.get(namespace)?.get(key);
    return v === undefined ? fallback : (v as T);
  }

  get(namespace: string, key: string): SettingValue {
    const field = this.schema(namespace).find((f) => f.key === key);
    if (!field) throw new Error(`Unknown setting ${namespace}.${key}`);
    return coerce(field, this.cache.get(namespace)?.get(key));
  }

  all(namespace: string): SettingsValues {
    return Object.fromEntries(this.schema(namespace).map((f) => [f.key, this.get(namespace, f.key)]));
  }

  core(): CoreSettings {
    return this.all('core') as unknown as CoreSettings;
  }

  async set(namespace: string, key: string, value: unknown): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO settings (namespace, key, value) VALUES (?, ?, ?) ON CONFLICT(namespace, key) DO UPDATE SET value = excluded.value',
      [namespace, key, JSON.stringify(value)],
    );
    const ns = this.cache.get(namespace) ?? new Map();
    ns.set(key, value);
    this.cache.set(namespace, ns);
    this.events.emit('settings:changed', { namespace, key });
  }

  async remove(namespace: string, key: string): Promise<void> {
    await this.db.runAsync('DELETE FROM settings WHERE namespace = ? AND key = ?', [namespace, key]);
    this.cache.get(namespace)?.delete(key);
    this.events.emit('settings:changed', { namespace, key });
  }
}
