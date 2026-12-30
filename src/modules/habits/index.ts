import { defineModule } from '@/core/module';

import { HABITS_COLOR, habitsMigrations, MODULE_ID, summaryFor } from './data';
import { HabitsCard } from './HabitsCard';
import { HistoryScreen } from './HistoryScreen';
import { ManageScreen } from './ManageScreen';
import { habitsCategories, onHabitsAction, requestHabitReminders } from './notifications';
import { habitsSettings } from './settings';

export default defineModule({
  id: MODULE_ID,
  name: 'Habits',
  description: 'Morning and evening routines.',
  icon: 'checklist',
  color: HABITS_COLOR,
  enabledByDefault: true,

  migrations: habitsMigrations,
  tables: ['habits_habits', 'habits_checks', 'habits_reminders'],
  settings: habitsSettings,

  TodayCard: HabitsCard,
  screens: {
    manage: { title: 'Edit habits', component: ManageScreen },
    history: { title: 'Habit history', component: HistoryScreen },
  },

  dailySummary: (ctx, day) => summaryFor(ctx, day.dateKey),

  notifications: {
    categories: habitsCategories,
    request: requestHabitReminders,
    onAction: (ctx, actionId, data) => onHabitsAction(ctx, actionId, data),
  },
});
