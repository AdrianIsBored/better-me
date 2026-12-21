import type { SqlDb } from './db/types';
import type { EventBus } from './events';
import type { ModuleDefinition } from './module';

/** Knows every module and which are switched on. */
export class ModuleRegistry {
  private enabled = new Map<string, boolean>();

  constructor(
    private db: SqlDb,
    private events: EventBus,
    readonly modules: ModuleDefinition[],
  ) {
    const ids = new Set<string>();
    for (const m of modules) {
      if (!/^[a-z][a-z0-9_]*$/.test(m.id)) throw new Error(`Module id "${m.id}" must be lowercase letters/digits/_`);
      if (ids.has(m.id)) throw new Error(`Duplicate module id "${m.id}"`);
      ids.add(m.id);
    }
  }

  async load(): Promise<void> {
    const rows = await this.db.getAllAsync<{ module_id: string; enabled: number }>(
      'SELECT module_id, enabled FROM module_state',
      [],
    );
    this.enabled = new Map(rows.map((r) => [r.module_id, r.enabled === 1]));
  }

  get(id: string): ModuleDefinition | undefined {
    return this.modules.find((m) => m.id === id);
  }

  isEnabled(id: string): boolean {
    const m = this.get(id);
    if (!m) return false;
    return this.enabled.get(id) ?? m.enabledByDefault;
  }

  enabledModules(): ModuleDefinition[] {
    return this.modules.filter((m) => this.isEnabled(m.id));
  }

  async setEnabled(id: string, enabled: boolean): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO module_state (module_id, enabled) VALUES (?, ?) ON CONFLICT(module_id) DO UPDATE SET enabled = excluded.enabled',
      [id, enabled ? 1 : 0],
    );
    this.enabled.set(id, enabled);
    this.events.emit('module:toggled', { moduleId: id, enabled });
  }
}
