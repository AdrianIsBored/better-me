import type { SettingField } from '@/core/settingsSchema';

export const gymSettings: SettingField[] = [
  { key: 'weeklyGoal', type: 'number', label: 'Weekly session goal', default: 3, min: 1, max: 14, step: 1 },
  { key: 'weightStep', type: 'number', label: 'Weight step', unit: 'kg', default: 2.5, min: 0.5, max: 10, step: 0.5 },
  { key: 'restSeconds', type: 'number', label: 'Rest timer', unit: 's', default: 90, min: 0, max: 600, step: 15,
    help: 'Shown on screen after each set. 0 turns it off.' },
  { key: 'remindersEnabled', type: 'boolean', label: 'Workout reminder', default: true,
    help: 'Only on gym days with no finished workout.' },
  { key: 'reminderAfterMin', type: 'number', label: 'Remind after the day starts', unit: 'min', default: 480, min: 0,
    max: 1080, step: 15, visibleIf: { key: 'remindersEnabled', equals: true } },
];
