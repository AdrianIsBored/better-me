import type { SettingField } from '@/core/settingsSchema';

const reminderVisible = { key: 'remindersEnabled', equals: true };

export const mealsSettings: SettingField[] = [
  { key: 'targetMode', type: 'select', label: 'Daily protein goal', default: 'auto',
    options: [{ label: 'From body weight', value: 'auto' }, { label: 'Fixed amount', value: 'manual' }] },
  { key: 'gPerKg', type: 'number', label: 'Grams per kg', default: 1.6, min: 0.8, max: 3, step: 0.1,
    visibleIf: { key: 'targetMode', equals: 'auto' } },
  { key: 'manualProteinG', type: 'number', label: 'Protein goal', unit: 'g', default: 85, min: 20, max: 400, step: 5,
    visibleIf: { key: 'targetMode', equals: 'manual' } },
  { key: 'extraOnTrainingG', type: 'number', label: 'Extra on training days', unit: 'g', default: 0, min: 0, max: 100 },
  { key: 'useCalorieTarget', type: 'boolean', label: 'Show a calorie target', default: false,
    help: 'Off: only your calorie total is shown.' },
  { key: 'calorieTarget', type: 'number', label: 'Calorie target', unit: 'kcal', default: 2000, min: 1200, max: 8000, step: 50,
    visibleIf: { key: 'useCalorieTarget', equals: true } },
  { key: 'remindersEnabled', type: 'boolean', label: 'Meal reminders', default: true },
  { key: 'breakfastAfterMin', type: 'number', label: 'Breakfast after waking', unit: 'min', default: 60, min: 0, max: 1080,
    step: 15, visibleIf: reminderVisible },
  { key: 'lunchAfterMin', type: 'number', label: 'Lunch after waking', unit: 'min', default: 300, min: 0, max: 1080,
    step: 15, visibleIf: reminderVisible },
  { key: 'dinnerAfterMin', type: 'number', label: 'Dinner after waking', unit: 'min', default: 600, min: 0, max: 1080,
    step: 15, visibleIf: reminderVisible },
  { key: 'eveningCheck', type: 'boolean', label: 'Evening protein check', default: true,
    help: 'About 2 h before your day ends, if protein is still short.', visibleIf: reminderVisible },
];
