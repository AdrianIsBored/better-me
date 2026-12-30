import type { SqlDb } from '../db/types';
import { addDays, toDateKey } from '../time';
import { diffSchedule, fingerprint, HORIZON_DAYS, planNotifications, type ScheduledRecord } from './planner';
import type { NotificationCandidate, NotificationCategoryDef } from './types';

/** The slice of the OS notification API the scheduler needs (real impl: expoNotificationsOS.ts). */
export interface NotificationOS {
  /** Pending notifications this app scheduled: identifier + our data. */
  getPending(): Promise<{ id: string; data: Record<string, unknown> }[]>;
  schedule(c: NotificationCandidate, extraData: Record<string, unknown>): Promise<string>;
  cancel(id: string): Promise<void>;
  setCategories(categories: NotificationCategoryDef[], actionsOpenApp: boolean): Promise<void>;
}

export interface CandidateSource {
  moduleId: string;
  request(days: string[], now: Date): Promise<NotificationCandidate[]>;
}

export interface SchedulerDeps {
  db: SqlDb;
  os: NotificationOS;
  /** Currently enabled sources (core + enabled modules). */
  sources(): CandidateSource[];
  quietHours(): { quietStart: string; quietEnd: string };
  now?: () => Date;
}

export interface RefreshResult {
  planned: number;
  added: number;
  cancelled: number;
  kept: number;
  candidates: number;
  errors: string[];
}

/**
 * The ONE place that talks to iOS about scheduling. Modules hand it
 * candidates; it keeps a rolling window of the most important ones within
 * iOS's ~64 pending-notification limit, and tops up whenever asked.
 */
export class NotificationScheduler {
  private running: Promise<RefreshResult> | null = null;
  private rerun = false;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  lastResult: RefreshResult | null = null;
  lastRunAt: Date | null = null;

  constructor(private deps: SchedulerDeps) {}

  /** Coalesces many quick requests into one refresh. */
  requestRefresh(_reason: string, delayMs = 400): void {
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.debounce = null;
      void this.refresh();
    }, delayMs);
  }

  /** Re-plans now. Concurrent calls share one run, plus one follow-up run. */
  async refresh(): Promise<RefreshResult> {
    if (this.running) {
      this.rerun = true;
      return this.running;
    }
    this.running = this.doRefresh();
    try {
      const r = await this.running;
      return r;
    } finally {
      this.running = null;
      if (this.rerun) {
        this.rerun = false;
        void this.refresh();
      }
    }
  }

  private async doRefresh(): Promise<RefreshResult> {
    const now = this.deps.now?.() ?? new Date();
    const today = toDateKey(now);
    const days = Array.from({ length: HORIZON_DAYS + 1 }, (_, i) => addDays(today, i));
    const errors: string[] = [];

    const candidates: NotificationCandidate[] = [];
    for (const src of this.deps.sources()) {
      try {
        const cs = await src.request(days, now);
        candidates.push(...cs.map((c) => ({ ...c, moduleId: src.moduleId })));
      } catch (e) {
        errors.push(`${src.moduleId}: ${String(e)}`);
      }
    }

    const { quietStart, quietEnd } = this.deps.quietHours();
    const horizonEnd = new Date(now.getTime() + HORIZON_DAYS * 86_400_000);
    const desired = planNotifications(candidates, { now, horizonEnd, quietStart, quietEnd });

    const pending = await this.deps.os.getPending();
    const existing: ScheduledRecord[] = pending
      .filter((p) => typeof p.data.__key === 'string')
      .map((p) => ({ key: p.data.__key as string, osId: p.id, fingerprint: String(p.data.__fp ?? '') }));
    const { toCancel, toAdd, kept } = diffSchedule(desired, existing);

    for (const c of toCancel) {
      try {
        await this.deps.os.cancel(c.osId);
      } catch (e) {
        errors.push(`cancel ${c.key}: ${String(e)}`);
      }
    }
    let added = 0;
    for (const c of toAdd) {
      try {
        await this.deps.os.schedule(c, { __key: c.key, __fp: fingerprint(c), __module: c.moduleId, __at: c.fireAt.getTime() });
        added++;
      } catch (e) {
        errors.push(`schedule ${c.key}: ${String(e)}`);
      }
    }

    await this.mirror(desired);
    const result: RefreshResult = {
      planned: desired.length,
      added,
      cancelled: toCancel.length,
      kept,
      candidates: candidates.length,
      errors,
    };
    if (errors.length) console.warn('[scheduler]', errors);
    this.lastResult = result;
    this.lastRunAt = now;
    return result;
  }

  /** Mirrors the plan into SQLite for the debug screen. */
  private async mirror(desired: NotificationCandidate[]) {
    await this.deps.db.withTransactionAsync(async () => {
      await this.deps.db.runAsync('DELETE FROM scheduled_notifications', []);
      for (const c of desired) {
        await this.deps.db.runAsync(
          'INSERT OR REPLACE INTO scheduled_notifications (key, module_id, os_id, fire_at, fingerprint) VALUES (?, ?, ?, ?, ?)',
          [c.key, c.moduleId, c.key, c.fireAt.getTime(), fingerprint(c)],
        );
      }
    });
  }

  /** Returns true the first time a response id is seen; false for duplicates. */
  async claimResponse(id: string): Promise<boolean> {
    const r = await this.deps.db.runAsync('INSERT OR IGNORE INTO handled_responses (id, handled_at) VALUES (?, ?)', [
      id,
      Date.now(),
    ]);
    // Keep the table small.
    await this.deps.db.runAsync('DELETE FROM handled_responses WHERE handled_at < ?', [Date.now() - 14 * 86_400_000]);
    return r.changes > 0;
  }
}
