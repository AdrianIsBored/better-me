# Roadmap

## Done

### Stage 0 — Discovery
- Expo app + native SwiftUI widgets; a sideloaded **dev build** for fast previews; release builds from GitHub Actions.
- Defaults: 53 kg → water 1,850 ml/day, protein ~85 g (Stage 3); persistent reminders; calm minimal look.

### Stage 1 — Core + Water (+ build pipeline, moved forward from Stage 2)
- Core: module registry, SQLite with versioned migrations, event bus, settings with auto-generated screens,
  Schedule service (waking window, "I'm up", day types, time blocks, recurrence rules), progress and streaks.
- Central **NotificationScheduler**: rolling 3-day window, ≤ 60 slots, priorities, quiet hours, diffing, tops up on every open.
- Morning "Are you up?" notification with an **I'm up** button.
- **Water**: target from body weight (+ extra on training days), quick-add 150/250/500, undo, history + 7-day chart,
  pace-based reminders (hourly when persistent), one follow-up nudge, actionable notification (+250 / +500 / snooze 20 min).
- **Today** screen with overall ring and streak. **Settings**: you & your day, modules, backup, scheduled-reminders view.
- **Backup**: JSON export via the share sheet; validated import.
- **Widget**: Home (small/medium) + Lock Screen (circular/rectangular/inline) daily progress.
- GitHub Actions workflow building unsigned dev/release `.ipa`s; docs: ARCHITECTURE, ADDING_A_MODULE, INSTALL.
- Unit tests for scheduler, recurrence, day windows, migrations, backup, streaks and water logic.

### Stage 3 — Meals & Protein (0.2.0)
- Protein goal from weight (~85 g), calorie total (target optional), saved foods and quick add, meal slots, 7-day history.
- Reminders 1, 5 and 10 h after "I'm up", one follow-up, evening protein check; favourite foods as notification buttons.

### Stage 4 — Bible (0.2.0)
- 30 retold stories (22 New Testament, 8 Old), key verse, reflection question, private notes, reading streak, daily reminder.
- 66 verses of the day (World English Bible) and a separate **Verse of the day** widget holding a week of verses.
- Tapping a notification now opens the matching screen.

### Stage 5 — Gym, Habits, Bible page, wheels (0.3.0)
- **Gym** tab: workouts and sets with last time and bests, routines, chosen weekdays or a one-off "Gym today" (shared as the
  `training` day type, so Water adds its extra), weekly goal, one reminder, and a year grid of gym days in GitHub style.
- **Habits**: teeth and face morning and evening, Tretinoin as a prescription item with no schedule until the user enters
  their prescriber's nights. At most one grouped reminder per slot; names can be hidden on the Lock Screen.
- **Bible** has its own tab.
- **Wheels** with haptic clicks: a dial for water, rulers for servings, protein, calories, weight and reps.
- 105 common foods (USDA SR Legacy values, typical serving weights).
- Defaults chosen without asking, all changeable: no gym days set, no calorie target, water is logged only on "Log".

### Meals redesign (after 0.3.0, not built yet)
- Meals card with a protein/calorie dial and a tile per meal; a food menu to pick several foods by item or grams and log
  them together; repeat an earlier meal; own foods per serving or per 100 g; Undo takes back the whole batch.
- Meal reminders open the menu for that meal. Starting a starter workout no longer saves a routine.
- Set the version to 0.4.0 before the next build.

## Next

- **Stage 2 — finish the widgets**: the app and reminders install and work with Sideloadly, but its free tier signs
  without the App Group the widgets need, so they stay blank. iloader should sign it correctly, but as of
  30 Dec 2026 Apple drops its sign-in (version 2.4.8, two servers, two networks). Retry when iloader updates,
  then update `docs/INSTALL.md`.
- **Weekly re-sign**: 0.2.0 was installed with Sideloadly on 30 Dec 2026 (it still signs in after Apple's 26 Dec change).
  Reinstall the same `.ipa` within 7 days, by 6 Jan 2027, to keep the app opening.

## Ideas backlog

- More protein on training days (Water already adds its extra)
- Advanced calendar: weekly planner, time blocks, "if gym day then…" rules, agenda across modules
- Water that fills up behind the dial; a Today that changes with the time of day; a perfect-day grid
- Sleep / wind-down routine; journal & gratitude; weekly review & charts; motivation quotes
- Sick-day / skip-day mode (streak skip days are already supported in the streak logic)
- Weekly "back up your data" reminder; automatic backup to Files
- Interactive widget buttons (log water from the widget, iOS 17+)
- App icon and splash in the Better Me style
