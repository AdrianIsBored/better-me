# Better Me — Architecture

A personal iOS app built with **Expo SDK 58 + React Native + TypeScript (strict)** and **expo-router**.
It is designed as a **core plus feature modules**: adding "Gym" or "Meals" means adding a folder, not rewriting the app.

```
src/
  app/                    Routes (expo-router). Thin: they render core screens or module screens.
    (tabs)/index.tsx      Today
    (tabs)/gym, bible     Pages of modules that have their own tab
    (tabs)/settings.tsx   Settings (core settings, module toggles, backup, reminders)
    settings/module/[id]  Auto-generated settings screen for any module
    m/[module]/[screen]   Any module screen, e.g. /m/water/history
  core/                   Everything shared. Modules only ever import from here.
  modules/
    index.ts              The ONE list of modules (the only file that imports modules)
    water/                Water module
    _template/            Copy this to start a new module
  widgets/
    DailyProgressWidget   Home + Lock Screen widget (SwiftUI via expo-widgets)
```

## The core

| Piece | File | What it does |
|---|---|---|
| App lifecycle | `core/AppCore.ts` | Boots everything: migrations → settings → modules → notifications. Builds each module's `ModuleContext`. Handles notification taps. Pushes progress to the widget. |
| React glue | `core/CoreProvider.tsx` | Opens SQLite, creates `AppCore`, listens for notification responses and app foreground. Hooks: `useCore`, `useRefreshKey`, `useAsync`. |
| Storage | `core/db/*` | `SqlDb` interface (expo-sqlite in the app, sql.js in tests). **Versioned migrations per owner** (`core` or a module id), each in a transaction, tracked in `schema_migrations`. |
| Settings | `core/settings.ts`, `core/settingsSchema.ts` | Key/value JSON settings per namespace. A module declares a schema; the settings screen is generated from it. `<module>.state` namespaces hold internal state (e.g. snooze). |
| Module registry | `core/registry.ts` | Which modules exist and which are switched on. Turning a module off hides it and stops its reminders; its data stays. |
| Event bus | `core/events.ts` | Typed pub/sub. Modules extend `AppEvents` with their own events. This is how modules talk without importing each other. |
| Schedule / calendar | `core/schedule/*` | Waking window per day ("I'm up" or default wake time → bedtime), **day types** (e.g. `training`) and **time blocks**, driven by **recurrence rules** (`daily`, `weekly` with interval, `everyNDays`, `dates`, with start/end/except). Any module can read it and write rules it owns. |
| Notifications | `core/notifications/*` | The central `NotificationScheduler` (see below). |
| Progress & streaks | `core/ProgressService.ts`, `core/streaks.ts` | Each module's daily value/target goes into `daily_progress`; per-module and overall streaks are derived from it. |
| Backup | `core/backup.ts` + `app/settings/backup.tsx` | JSON export of all tables via the iOS share sheet; validated, all-or-nothing import. |
| Widgets | `core/widgetSync.ts` | Pushes today's progress to the widget (no-op in Expo Go). |
| UI kit | `core/ui/*`, `core/theme.ts` | Calm, minimal components that follow light/dark mode. |

## Notifications: one scheduler for everything

iOS keeps only **64 pending local notifications** per app. So **no module ever schedules a notification itself**.
Instead each module implements `notifications.request(ctx)` and returns *candidates* for the next few days.

On every app open / foreground / data change, the scheduler:

1. asks the core and every **enabled** module for candidates over the next 3 days (`HORIZON_DAYS`);
2. drops past ones, ones in **quiet hours** (unless `ignoreQuietHours`), and duplicates;
3. ranks them: **nearest 24 h first**, then **priority** (`high` / `normal` / `low`), then time;
4. keeps the top **60** (a few slots spare);
5. diffs against what iOS already has (by key + content fingerprint), and only cancels/schedules the difference.

Because the plan is recomputed whenever data changes, modules can make reminders **conditional**: Water only asks for a reminder at a given time if you'd be behind pace then, so logging water removes reminders you no longer need.

**Action buttons** are notification *categories* registered by modules (e.g. Water's `+250 ml`, `+500 ml`, `Snooze`). A tap is routed by `AppCore.handleNotificationResponse` to the owning module's `onAction`, **at most once per response** (`handled_responses` table). The setting *Notification buttons open the app* is a fallback if background logging is ever unreliable on your phone.

The core's own reminder is the **morning prompt** ("Are you up?" with an *I'm up* button) at your default wake time, skipped once you've tapped it.

## Day flow

```
Morning prompt / "I'm up" button ──► schedule.markAwake() ──► 'day:awake' + 'schedule:changed'
                                                                  │
                     waking window = tap time … bedtime ◄─────────┘
                                                                  ▼
                                              scheduler re-plans (Water's reminders shift)
```

## Data model (SQLite, `better-me.db`)

Core tables (migration `core` v1): `settings`, `module_state`, `day_log`, `schedule_rules`, `daily_progress`,
`scheduled_notifications` (mirror of what iOS has, for the debug screen), `handled_responses`, plus `schema_migrations`.

Module tables are prefixed with the module id, e.g. `water_entries (id, date, ts, ml, source)`.

## Rules for modules

- Export one `ModuleDefinition` (`defineModule({...})`) from `src/modules/<id>/index.ts`.
- **Never import another module.** Use core services and events (`ctx.events`), or the Schedule service (day types).
- Never call `expo-notifications` directly — return candidates from `notifications.request`.
- After changing data, call `ctx.progress.changed(id, dateKey)` so Today, streaks, reminders and the widget refresh.
- Tables: prefix with your id, list them in `tables` (backups), and only ever **add** migrations.

## Builds & widgets

- **Expo Go** works for everything except widgets (the widget code is skipped there).
- The **development build** ("Better Me Dev", `com.betterme.app.dev`) includes the native widget and loads JS from your PC.
- The **release build** ("Better Me", `com.betterme.app`) has the JS bundled in.
- Both are built unsigned by `.github/workflows/build-ios.yml` and signed on your phone by SideStore. See `docs/INSTALL.md`.
- The widget (`src/widgets/DailyProgressWidget.tsx`) is written with `@expo/ui` SwiftUI components and rendered natively by WidgetKit. The app shares data with it through the **App Group** `group.<bundle id>`.
- `app.config.ts` sets `enableRemoteNotifications: false` so the build has **no push entitlement** (a free Apple ID can't sign it).

## Tests

`npm test` runs Jest. Tests cover the scheduler window (capacity, quiet hours, priority, diffing, dedupe), recurrence rules and day windows, migrations (including rollback on failure), backup round-trip/validation, streaks and Water's target/pace/reminder logic.
