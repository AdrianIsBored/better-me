import type { ComponentType } from 'react';
import type { SFSymbol } from 'sf-symbols-typescript';

import type { Migration, SqlDb } from './db/types';
import type { EventBus } from './events';
import type { NotificationCandidate, NotificationCategoryDef } from './notifications/types';
import type { ProgressService } from './ProgressService';
import type { DayInfo, ScheduleService } from './schedule/ScheduleService';
import type { CoreSettings, SettingsStore } from './settings';
import type { SettingField, SettingValue, SettingsValues } from './settingsSchema';
import type { DateKey } from './time';

/** Everything a module may use. Modules get core services only — never other modules. */
export interface ModuleContext {
  moduleId: string;
  db: SqlDb;
  events: EventBus;
  schedule: ScheduleService;
  progress: ProgressService;
  /** This module's settings (defaults applied). */
  settings: {
    all(): SettingsValues;
    get(key: string): SettingValue;
    set(key: string, value: SettingValue): Promise<void>;
    /** Internal state that isn't a user setting (e.g. "snoozeUntil"). */
    getState<T>(key: string, fallback: T): T;
    setState(key: string, value: unknown): Promise<void>;
  };
  core(): CoreSettings;
  /** Ask the central scheduler to re-plan (call after anything that changes reminders). */
  requestReschedule(reason: string): void;
  /** Raw store, for advanced cases. */
  settingsStore: SettingsStore;
}

export interface NotificationRequestContext extends ModuleContext {
  now: Date;
  /** Days to plan for, today first. */
  days: DayInfo[];
}

/** A module's progress for one day: feeds Today, streaks and the widget. */
export interface DailySummary {
  value: number;
  target: number;
  unit: string;
  /** Short text for widgets, e.g. "1.2 / 1.9 L". */
  short: string;
}

/** A short line of text for the widgets, e.g. a verse and its reference. */
export interface WidgetNote {
  text: string;
  caption: string;
}

export interface TodayCardProps {
  ctx: ModuleContext;
  dateKey: DateKey;
  /** Increments whenever data may have changed — re-query when it does. */
  refreshKey: number;
  /** Today opens one card at a time. Build it with <TodayRow>: what is used daily in `always`, the rest inside. */
  open: boolean;
  onToggle: () => void;
}

export interface ModuleScreen {
  title: string;
  component: ComponentType<{ ctx: ModuleContext }>;
  /** Slides up over the page instead of being pushed. The screen adds its own close button. */
  sheet?: boolean;
  /** Needs something to open with (an id, a meal), so it isn't listed on the module's settings page. */
  unlisted?: boolean;
}

export interface ModuleDefinition {
  /** Stable id: used in table names, settings and routes. Never change it. */
  id: string;
  name: string;
  description: string;
  /** SF Symbol name, e.g. "drop.fill". */
  icon: SFSymbol;
  /** Accent colour for this module's card/progress. */
  color: string;
  enabledByDefault: boolean;

  /** Database migrations for this module's own tables (prefix tables with the module id). */
  migrations: Migration[];
  /** Tables to include in backups. */
  tables: string[];

  /** Generates this module's Settings screen. */
  settings: SettingField[];

  /** Shown on the Today screen. Leave out if the module only has its own tab. */
  TodayCard?: ComponentType<TodayCardProps>;
  /** A compact dial at the top of Today, for something logged many times a day. Build it with <DialTile>. */
  TodayDial?: ComponentType<TodayCardProps & { size: number }>;
  /** Shown under the dials while this module's one is open: other amounts, undo, history. */
  TodayDetails?: ComponentType<Pick<TodayCardProps, 'ctx' | 'dateKey' | 'refreshKey'>>;
  /** The module's own tab. Also needs a route file in src/app/(tabs) and a trigger in its _layout. */
  page?: ComponentType<{ ctx: ModuleContext }>;
  /** Extra screens, reachable at /m/<id>/<screenKey>. */
  screens?: Record<string, ModuleScreen>;

  /** Today's (or any day's) progress. Return null if this module has no daily goal. */
  dailySummary?(ctx: ModuleContext, day: DayInfo): Promise<DailySummary | null>;

  /** Text for the widgets on a given day (e.g. verse of the day). Must work for future days too. */
  widgetNote?(ctx: ModuleContext, day: DayInfo): Promise<WidgetNote | null>;

  /** Reminders — registered with the central NotificationScheduler, never scheduled directly. */
  notifications?: {
    /** Action-button sets. A function lets button titles follow settings (re-registered on change). */
    categories?: NotificationCategoryDef[] | ((ctx: ModuleContext) => NotificationCategoryDef[]);
    /** Return every reminder you'd like in the planning window; the scheduler picks what fits. */
    request(ctx: NotificationRequestContext): Promise<NotificationCandidate[]>;
    /** A notification button was tapped (actionId is the action's id; 'default' = body tap). */
    onAction?(ctx: ModuleContext, actionId: string, data: Record<string, unknown>): Promise<void>;
  };

  /** Runs once at app start, after migrations. Subscribe to events here. */
  onInit?(ctx: ModuleContext): void | Promise<void>;
}

export function defineModule(def: ModuleDefinition): ModuleDefinition {
  return def;
}
