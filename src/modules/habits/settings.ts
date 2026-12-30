import type { SettingField } from '@/core/settingsSchema';

const on = { key: 'remindersEnabled', equals: true };

export const habitsSettings: SettingField[] = [
  { key: 'remindersEnabled', type: 'boolean', label: 'Routine reminders', default: true,
    help: 'One in the morning and one in the evening, only if something is left.' },
  { key: 'morningAfterMin', type: 'number', label: 'Morning, after day starts', unit: 'min', default: 20,
    min: 0, max: 240, step: 5, visibleIf: on },
  { key: 'eveningBeforeMin', type: 'number', label: 'Evening, before day ends', unit: 'min', default: 60,
    min: 0, max: 360, step: 5, visibleIf: on },
  { key: 'followUp', type: 'boolean', label: 'Follow-up nudge', default: true,
    help: 'One more 20 minutes later if something is still left. Not in the Gentle style.', visibleIf: on },
  { key: 'showNames', type: 'boolean', label: 'Show habit names in reminders', default: true,
    help: 'Reminders appear on the Lock Screen. Turn off for generic text.', visibleIf: on },
];
