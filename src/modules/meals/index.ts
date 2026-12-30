import { defineModule } from '@/core/module';

import { MEALS_COLOR } from './colors';
import { mealsMigrations, MODULE_ID, syncNotifyFoods, targetFor, totalsFor } from './data';
import { shortProgress } from './logic';
import { MealsAddScreen } from './MealsAddScreen';
import { MealsDetails, MealsDial } from './MealsDial';
import { MealsEditScreen } from './MealsEditScreen';
import { MealsHistoryScreen } from './MealsHistoryScreen';
import { mealsCategories, onMealsAction, requestMealReminders } from './notifications';
import { mealsSettings } from './settings';

export default defineModule({
  id: MODULE_ID,
  name: 'Meals & Protein',
  description: 'Protein goal, calorie total, one-tap foods and meal reminders.',
  icon: 'fork.knife',
  color: MEALS_COLOR,
  enabledByDefault: true,

  migrations: mealsMigrations,
  tables: ['meals_foods', 'meals_entries'],
  settings: mealsSettings,

  TodayDial: MealsDial,
  TodayDetails: MealsDetails,
  screens: {
    add: { title: 'Add food', component: MealsAddScreen, sheet: true },
    edit: { title: 'Edit entry', component: MealsEditScreen, unlisted: true },
    history: { title: 'Meals & Protein', component: MealsHistoryScreen },
  },

  async dailySummary(ctx, day) {
    const target = targetFor(ctx, day);
    const { protein } = await totalsFor(ctx, day.dateKey);
    return {
      value: protein,
      target,
      unit: 'g',
      short: shortProgress(protein, target),
    };
  },

  notifications: {
    categories: mealsCategories,
    request: requestMealReminders,
    onAction: (ctx, actionId, data) => onMealsAction(ctx, actionId, data),
  },

  onInit: syncNotifyFoods,
});
