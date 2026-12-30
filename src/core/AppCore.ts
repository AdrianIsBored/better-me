import { CORE_BACKUP_TABLES, coreMigrations } from './db/coreMigrations';
import { allVersions, runMigrations } from './db/migrations';
import type { SqlDb } from './db/types';
import { EventBus } from './events';
import type { DailySummary, ModuleContext, ModuleDefinition, WidgetNote } from './module';
import { NotificationScheduler, type CandidateSource, type NotificationOS } from './notifications/NotificationScheduler';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from './notifications/types';
import { ProgressService } from './ProgressService';
import { ModuleRegistry } from './registry';
import { ScheduleService } from './schedule/ScheduleService';
import { coreSettingsSchema, SettingsStore } from './settings';
import type { Streak } from './streaks';
import { addDays, atTime, parseTime, toDateKey } from './time';

export const CORE_CATEGORIES: NotificationCategoryDef[] = [
  { id: 'core_wake', actions: [{ id: 'awake', title: "I'm up" }] },
];

export interface TodaySummary {
  module: ModuleDefinition;
  summary: DailySummary;
}

/**
 * Wires the core services together and owns the app lifecycle.
 * Created once at startup (see CoreProvider); platform pieces are injected
 * so the whole thing can run in tests.
 */
export class AppCore {
  readonly events = new EventBus();
  readonly settings: SettingsStore;
  readonly registry: ModuleRegistry;
  readonly schedule: ScheduleService;
  readonly progress: ProgressService;
  readonly scheduler: NotificationScheduler;
  private contexts = new Map<string, ModuleContext>();
  private progressTimer: ReturnType<typeof setTimeout> | null = null;
  /** Receives the latest widget data (no-op in tests / Expo Go). */
  onWidgetData: (data: import('@/widgets/DailyProgressWidget').DailyProgressProps) => void = () => {};
  /** Receives the coming days' widget text, today first (empty = nothing to show). */
  onWidgetNotes: (notes: (WidgetNote & { dateKey: string })[]) => void = () => {};

  constructor(
    readonly db: SqlDb,
    modules: ModuleDefinition[],
    private os: NotificationOS,
    now: () => Date = () => new Date(),
  ) {
    this.now = now;
    this.settings = new SettingsStore(db, this.events);
    this.registry = new ModuleRegistry(db, this.events, modules);
    this.schedule = new ScheduleService(db, this.events, this.settings);
    this.progress = new ProgressService(db, this.events);
    this.scheduler = new NotificationScheduler({
      db,
      os,
      now,
      sources: () => this.notificationSources(),
      quietHours: () => {
        const c = this.settings.core();
        return { quietStart: c.quietStart, quietEnd: c.quietEnd };
      },
    });
  }

  readonly now: () => Date;

  async boot(): Promise<void> {
    await runMigrations(this.db, 'core', coreMigrations);
    // Every module's tables exist even when disabled, so toggling never loses data.
    for (const m of this.registry.modules) await runMigrations(this.db, m.id, m.migrations);

    this.settings.registerSchema('core', coreSettingsSchema);
    for (const m of this.registry.modules) this.settings.registerSchema(m.id, m.settings);
    await this.settings.load();
    await this.registry.load();

    for (const m of this.registry.modules) await m.onInit?.(this.ctx(m.id));

    const replan = (reason: string) => () => this.scheduler.requestRefresh(reason);
    this.events.on('settings:changed', (e) => {
      if (!e.namespace.endsWith('.state')) void this.registerCategories();
      replan('settings')();
      this.queueProgress();
    });
    this.events.on('module:toggled', () => {
      replan('module toggled')();
      this.queueProgress();
    });
    this.events.on('schedule:changed', () => {
      replan('schedule')();
      this.queueProgress();
    });
    this.events.on('progress:changed', () => {
      replan('progress')();
      this.queueProgress();
    });
    this.events.on('backup:imported', () => {
      // Buttons can name restored foods, so they change with the data.
      void this.registerCategories();
      replan('import')();
      this.queueProgress();
    });
    this.events.on('app:foreground', () => {
      replan('foreground')();
      this.queueProgress();
    });

    await this.registerCategories();
  }

  /** The context object handed to a module. */
  ctx(moduleId: string): ModuleContext {
    const existing = this.contexts.get(moduleId);
    if (existing) return existing;
    const c: ModuleContext = {
      moduleId,
      db: this.db,
      events: this.events,
      schedule: this.schedule,
      progress: this.progress,
      settingsStore: this.settings,
      core: () => this.settings.core(),
      requestReschedule: (reason) => this.scheduler.requestRefresh(`${moduleId}: ${reason}`),
      settings: {
        all: () => this.settings.all(moduleId),
        get: (key) => this.settings.get(moduleId, key),
        set: (key, value) => this.settings.set(moduleId, key, value),
        getState: (key, fallback) => this.settings.getRaw(`${moduleId}.state`, key, fallback),
        setState: async (key, value) => {
          await this.settings.set(`${moduleId}.state`, key, value);
        },
      },
    };
    this.contexts.set(moduleId, c);
    return c;
  }

  allCategories(): NotificationCategoryDef[] {
    return [
      ...CORE_CATEGORIES,
      ...this.registry.modules.flatMap((m) => {
        const c = m.notifications?.categories;
        return typeof c === 'function' ? c(this.ctx(m.id)) : (c ?? []);
      }),
    ];
  }

  async registerCategories() {
    try {
      await this.os.setCategories(this.allCategories(), this.settings.core().actionsOpenApp);
    } catch (e) {
      console.warn('[core] could not register notification categories', e);
    }
  }

  backupTables(): string[] {
    return [...CORE_BACKUP_TABLES, ...this.registry.modules.flatMap((m) => m.tables)];
  }

  schemaVersions() {
    return allVersions(this.db);
  }

  private notificationSources(): CandidateSource[] {
    const sources: CandidateSource[] = [
      { moduleId: 'core', request: (days) => this.coreCandidates(days) },
    ];
    for (const m of this.registry.enabledModules()) {
      const n = m.notifications;
      if (!n) continue;
      sources.push({
        moduleId: m.id,
        request: async (days, now) => {
          const infos = await Promise.all(days.map((d) => this.schedule.getDayInfo(d)));
          return n.request({ ...this.ctx(m.id), now, days: infos });
        },
      });
    }
    return sources;
  }

  /** Core's own reminders: the morning "Are you up?" prompt. */
  private async coreCandidates(days: string[]): Promise<NotificationCandidate[]> {
    const core = this.settings.core();
    if (!core.morningPrompt) return [];
    const out: NotificationCandidate[] = [];
    for (const d of days) {
      const info = await this.schedule.getDayInfo(d);
      if (info.awakeTapped) continue;
      out.push({
        key: `core:wake:${d}`,
        moduleId: 'core',
        fireAt: atTime(d, parseTime(core.defaultWakeTime)),
        title: 'Good morning ☀️',
        body: "Tap \u201cI'm up\u201d to start today's reminders from now.",
        priority: Priority.high,
        categoryId: 'core_wake',
      });
    }
    return out;
  }

  /**
   * Handles a tap on a notification or one of its buttons. Safe to call twice for the same response.
   * Returns the in-app path to open (the notification's `data.url`) for a fresh body tap, else null.
   */
  async handleNotificationResponse(r: {
    notificationId: string;
    actionId: string; // 'default' for a body tap
    data: Record<string, unknown>;
  }): Promise<string | null> {
    // The time is part of it: a snoozed reminder comes back under the same id and can be snoozed again.
    const at = r.data.__at === undefined ? '' : `|${String(r.data.__at)}`;
    const fresh = await this.scheduler.claimResponse(`${r.notificationId}|${r.actionId}${at}`);
    if (!fresh) return null;
    const moduleId = typeof r.data.__module === 'string' ? r.data.__module : null;
    if (moduleId === 'core') {
      if (r.actionId === 'awake') await this.schedule.markAwake(this.now());
    } else if (moduleId) {
      const m = this.registry.get(moduleId);
      if (m && this.registry.isEnabled(moduleId)) await m.notifications?.onAction?.(this.ctx(moduleId), r.actionId, r.data);
    }
    this.scheduler.requestRefresh('notification response', 50);
    const { url } = r.data;
    return r.actionId === 'default' && typeof url === 'string' && url.startsWith('/') ? url : null;
  }

  /** Today's summaries for enabled modules that have a daily goal. */
  async todaySummaries(dateKey = toDateKey(this.now())): Promise<TodaySummary[]> {
    const day = await this.schedule.getDayInfo(dateKey);
    const out: TodaySummary[] = [];
    for (const m of this.registry.enabledModules()) {
      if (!m.dailySummary) continue;
      try {
        const s = await m.dailySummary(this.ctx(m.id), day);
        if (s) out.push({ module: m, summary: s });
      } catch (e) {
        console.warn(`[core] ${m.id}.dailySummary failed`, e);
      }
    }
    return out;
  }

  /** Counts every enabled module that can have a goal, so the streak is the same on rest days and goal days. */
  overallStreak(today = toDateKey(this.now())): Promise<Streak> {
    const ids = this.registry.enabledModules().filter((m) => m.dailySummary).map((m) => m.id);
    return this.progress.overallStreak(ids, today);
  }

  private queueProgress() {
    if (this.progressTimer) clearTimeout(this.progressTimer);
    this.progressTimer = setTimeout(() => {
      this.progressTimer = null;
      void this.syncProgress();
    }, 250);
  }

  /** Records today's progress, so streaks read after this include it. */
  async recordToday(): Promise<TodaySummary[]> {
    const today = toDateKey(this.now());
    const summaries = await this.todaySummaries(today);
    for (const { module, summary } of summaries) await this.progress.record(module.id, today, summary.value, summary.target);
    const ids = summaries.map((s) => s.module.id);
    for (const m of this.registry.enabledModules()) if (!ids.includes(m.id)) await this.progress.clear(m.id, today);
    return summaries;
  }

  /** Records today's progress for streaks and pushes it to the widget. */
  async syncProgress(): Promise<void> {
    const today = toDateKey(this.now());
    const summaries = await this.recordToday();
    const overall = await this.overallStreak(today);
    const ratio = (s: DailySummary) => (s.target > 0 ? Math.min(1, s.value / s.target) : 0);
    this.onWidgetData({
      date: today,
      overall: summaries.length ? summaries.reduce((a, s) => a + ratio(s.summary), 0) / summaries.length : 0,
      streak: overall.current,
      items: summaries.map(({ module, summary }) => ({
        id: module.id,
        name: module.name,
        icon: module.icon,
        color: module.color,
        short: summary.short,
        ratio: ratio(summary),
      })),
    });
    this.onWidgetNotes(await this.widgetNotes(today));
  }

  /** A week of text from the first enabled module that has some, so the widget changes without opening the app. */
  private async widgetNotes(today: string): Promise<(WidgetNote & { dateKey: string })[]> {
    const source = this.registry.enabledModules().find((m) => m.widgetNote);
    if (!source?.widgetNote) return [];
    const out: (WidgetNote & { dateKey: string })[] = [];
    try {
      for (let i = 0; i < 7; i++) {
        const dateKey = addDays(today, i);
        const note = await source.widgetNote(this.ctx(source.id), await this.schedule.getDayInfo(dateKey));
        if (note) out.push({ ...note, dateKey });
      }
    } catch (e) {
      console.warn(`[core] ${source.id}.widgetNote failed`, e);
    }
    return out;
  }
}
