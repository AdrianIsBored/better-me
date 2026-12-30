# Adding a module (step by step)

Example: adding a **Gym** module with id `gym`. (Gym exists now; read it as a stand-in for yours.)

## 1. Copy the template

```powershell
Copy-Item -Recurse src/modules/_template src/modules/gym
```

## 2. Rename

In `src/modules/gym/index.tsx`:

- `const ID = 'template'` → `'gym'` (lowercase letters/digits/underscore; **never change it later**)
- `name`, `description`, `icon` (an [SF Symbol](https://developer.apple.com/sf-symbols/) name like `dumbbell.fill`), `color`
- `enabledByDefault: true`
- Table names: `template_entries` → `gym_…` (always prefix with your id)
- Event names: `'template:counted'` → `'gym:…'`
- Notification category id `template_actions` → `gym_actions` (letters, digits, `_` only)

## 3. Register it

`src/modules/index.ts`:

```ts
import gym from './gym';
export const modules: ModuleDefinition[] = [water, gym];
```

That's it for wiring: it now shows on **Today**, in **Settings → Modules** (with an auto-generated settings screen), its tables are created, included in backups, and its reminders go through the central scheduler.

## 4. Fill in the parts you need

| Part | What to do |
|---|---|
| `migrations` | `CREATE TABLE gym_…`. To change a table later, **add** `{ version: 2, … }`, never edit version 1. |
| `tables` | Every table you created, so backups include it. |
| `settings` | Fields of type `number`, `boolean`, `time`, `text`, `select`. Use `visibleIf` to show a field only when another has a value. Read with `ctx.settings.get('key')`. |
| `TodayCard` | Optional: leave it out if the module only has a page. A component receiving `{ ctx, dateKey, refreshKey, open, onToggle }`, built with `<TodayRow>`: daily actions in `always`, the rest inside, opened in place. Re-query in `useAsync(..., [dateKey, refreshKey])`. |
| `page` | Optional full tab of its own. Also add a file in `src/app/(tabs)/` that renders `ModuleTab`, and a trigger in its `_layout.tsx` (see `gym.tsx`). |
| `screens` | `{ history: { title, component } }` → reachable at `/m/gym/history` with `router.push({ pathname: '/m/[module]/[screen]', params: { module: 'gym', screen: 'history' } })`. |
| `TodayDial` + `TodayDetails` | Optional, instead of `TodayCard`: a compact dial at the top of Today (`<DialTile>`), and what opens under it. For things logged many times a day. |
| `screens.*.unlisted` | `true` for a screen that needs an id or similar, so module settings don't list it. |
| `settings[].section` | Heading to group fields under. |
| `screens.*.sheet` | `true` slides the screen up over the page. The screen adds its own close button (see `MealsAddScreen`). |
| `dailySummary` | Return `{ value, target, unit, short }` to appear in the overall ring, streaks and the widget. Return `null` if there's no daily goal. |
| `widgetNote` | Return `{ text, caption }` to feed the **Verse of the day** widget. It's asked for the next 7 days, so it must work for future dates. Only the first enabled module that has one is used. |
| `notifications.request` | Return candidates for `ctx.days` (today + next 3). Give each a **stable, unique key**, e.g. `gym:2026-12-21:workout`. Pick a priority: `Priority.high` only for things that must never be dropped. |
| `notifications.categories` + `onAction` | Action buttons and what they do. |
| `onInit` | Subscribe to events from core or other modules. |

## 5. Talking to other modules (without importing them)

- **Events**: declare yours in a `declare module '@/core/events' { interface AppEvents { 'gym:workoutDone': {...} } }` block, emit with `ctx.events.emit(...)`, and listen elsewhere with `ctx.events.on(...)`.
- **Schedule service**: a Gym module would mark gym days as a day type:

  ```ts
  await ctx.schedule.upsertRule({
    id: 'gym:days', owner: 'gym', kind: 'dayType', label: 'training',
    rule: { freq: 'weekly', byWeekday: [1, 3, 5] }, // Mon/Wed/Fri
  });
  ```

  Water already reads `day.dayTypes.includes('training')` and adds extra ml. Meals could do the same for protein. Neither module knows Gym exists.

## 6. Data changes → refresh

After any insert/update/delete:

```ts
ctx.progress.changed('gym', dateKey);
```

This refreshes Today, records progress for streaks, re-plans reminders and updates the widget.

If a change can land on an **earlier** day (backfill, a late reminder, work finished after midnight), also update that
day with `ctx.progress.record`: core only records today. See `recordPast` in `src/modules/gym/data.ts`.

## 7. Shared UI

- `@/core/ui/primitives`: `Screen`, `Card`, `Button`, `IconButton`, `Row`, `ProgressRing`… Keep controls out of a pressable
  `Card`, or VoiceOver can't reach them.
- `@/core/ui/wheels`: `DialWheel` (turn) and `RulerWheel` (flick), both with a haptic click per step. Let a wheel build a
  pending amount and save on a button, so a brush of the finger never logs anything.
- `@/core/ui/haptics`: `tick`, `tap`, `success`.

## 8. Test

Put pure logic (targets, plans, calculations) in a `logic.ts` with no React/DB imports, and test it in `src/modules/gym/__tests__/logic.test.ts`. Run `npm test`.

## Checklist

- [ ] Unique id, used as the prefix for tables, events, notification keys and category ids
- [ ] Listed in `src/modules/index.ts`
- [ ] `tables` lists every table
- [ ] No imports from other modules (`@/modules/...`)
- [ ] No direct `expo-notifications` calls
- [ ] `ctx.progress.changed` after data changes
- [ ] `npm run typecheck` and `npm test` pass
