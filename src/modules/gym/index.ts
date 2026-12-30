import { defineModule } from '@/core/module';
import { toDateKey } from '@/core/time';

import { closeStaleWorkout, finishedOn, GYM_TABLES, gymMigrations, MODULE_ID, setGymDay, syncGymRule } from './data';
import { ExercisesScreen } from './ExercisesScreen';
import { GYM_COLOR, GymCard } from './GymCard';
import { GymPage } from './GymPage';
import { HistoryScreen } from './HistoryScreen';
import { TRAINING } from './logic';
import { gymCategories, onGymAction, requestGymReminders } from './notifications';
import { gymSettings } from './settings';
import { WorkoutScreen } from './WorkoutScreen';

export default defineModule({
  id: MODULE_ID,
  name: 'Gym',
  description: 'Workouts, sets, gym days and a weekly session goal.',
  icon: 'dumbbell.fill',
  color: GYM_COLOR,
  enabledByDefault: true,

  migrations: gymMigrations,
  tables: GYM_TABLES,
  settings: gymSettings,

  TodayCard: GymCard,
  page: GymPage,
  screens: {
    workout: { title: 'Workout', component: WorkoutScreen },
    exercises: { title: 'Exercises', component: ExercisesScreen },
    history: { title: 'Gym history', component: HistoryScreen },
  },

  async dailySummary(ctx, day) {
    if (!day.dayTypes.includes(TRAINING)) return null;
    const value = (await finishedOn(ctx, day.dateKey)) ? 1 : 0;
    return { value, target: 1, unit: 'workout', short: `${value} / 1 workout` };
  },

  notifications: {
    categories: gymCategories,
    request: requestGymReminders,
    onAction: (ctx, actionId, data) => onGymAction(ctx, actionId, data),
  },

  async onInit(ctx) {
    ctx.events.on('module:toggled', (e) => {
      if (e.moduleId !== MODULE_ID) return;
      void syncGymRule(ctx, e.enabled).then(async () => {
        // Also drop a one-off "Gym today", or Water would keep its training extra.
        const today = toDateKey(new Date());
        if (!e.enabled && (await ctx.schedule.getDayInfo(today)).dayTypes.includes(TRAINING)) await setGymDay(ctx, today, false);
      });
    });
    ctx.events.on('backup:imported', () => void syncGymRule(ctx));
    ctx.events.on('app:foreground', () => void closeStaleWorkout(ctx));
    await syncGymRule(ctx);
    await closeStaleWorkout(ctx);
  },
});
