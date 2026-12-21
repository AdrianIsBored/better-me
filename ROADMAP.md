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

## Next

- **Stage 2 — Build & install on your phone**: create the GitHub repo, run the first build, install with SideStore,
  and confirm on the phone: the widget shows real data (App Group), notification buttons log in the background.
  Fix anything the first real build turns up.
- **Stage 3 — Meals & Protein**: protein + calories, target from weight (~85 g), 3 meals, favourite foods, meal-time reminders.
- **Stage 4 — Bible**: New Testament–focused reading of the well-known stories, streak, daily reminder,
  notes; verse-of-the-day on the widget (public-domain WEB/KJV text); open passages in YouVersion.

## Ideas backlog

- Gym (training days via the Schedule service → more water/protein automatically)
- Advanced calendar: weekly planner, time blocks, "if gym day then…" rules, agenda across modules
- Habits (yes/no or counter) with reminders
- Sleep / wind-down routine; journal & gratitude; weekly review & charts; motivation quotes
- Sick-day / skip-day mode (streak skip days are already supported in the streak logic)
- Weekly "back up your data" reminder; automatic backup to Files
- Interactive widget buttons (log water from the widget, iOS 17+)
- App icon and splash in the Better Me style
