import { defineModule } from '@/core/module';

import { MODULE_ID, targetFor, totalFor, waterMigrations } from './data';
import { formatMl } from './logic';
import { onWaterAction, requestWaterReminders, waterCategories } from './notifications';
import { WATER_COLOR, WaterDetails, WaterDial } from './WaterDial';
import { WaterHistoryScreen } from './WaterHistoryScreen';

export default defineModule({
  id: MODULE_ID,
  name: 'Water',
  description: 'Daily water target, quick-add and pace-based reminders.',
  icon: 'drop.fill',
  color: WATER_COLOR,
  enabledByDefault: true,

  migrations: waterMigrations,
  tables: ['water_entries'],

  settings: [
    { key: 'targetMode', type: 'select', label: 'Daily target', default: 'auto',
      options: [{ label: 'From body weight', value: 'auto' }, { label: 'Fixed amount', value: 'manual' }] },
    { key: 'mlPerKg', type: 'number', label: 'ml per kg', default: 35, min: 20, max: 60, step: 1,
      visibleIf: { key: 'targetMode', equals: 'auto' } },
    { key: 'manualTargetMl', type: 'number', label: 'Target', unit: 'ml', default: 2000, min: 500, max: 6000, step: 50,
      visibleIf: { key: 'targetMode', equals: 'manual' } },
    { key: 'extraOnTrainingMl', type: 'number', label: 'Extra on training days', unit: 'ml', default: 500, min: 0, max: 3000,
      help: 'Added when the day is marked as a training day (e.g. by a future Gym module).' },
    { key: 'quickAdd1', type: 'number', label: 'Quick-add 1', unit: 'ml', default: 150, min: 10, max: 2000 },
    { key: 'quickAdd2', type: 'number', label: 'Quick-add 2', unit: 'ml', default: 250, min: 10, max: 2000 },
    { key: 'quickAdd3', type: 'number', label: 'Quick-add 3', unit: 'ml', default: 500, min: 10, max: 2000 },
    { key: 'remindersEnabled', type: 'boolean', label: 'Reminders', default: true },
    { key: 'reminderInterval', type: 'select', label: 'Reminder interval', default: 'auto',
      help: 'Auto follows your reminder style: persistent 60 min, balanced 90, gentle 150.',
      options: [
        { label: 'Auto', value: 'auto' }, { label: '45 min', value: '45' }, { label: '1 h', value: '60' },
        { label: '1½ h', value: '90' }, { label: '2 h', value: '120' }, { label: '3 h', value: '180' },
      ] },
    { key: 'followUps', type: 'boolean', label: 'Follow-up nudge', default: true,
      help: "One more reminder 20 min later if you haven't logged anything." },
    { key: 'notifyAmountA', type: 'number', label: 'Notification button 1', unit: 'ml', default: 250, min: 10, max: 2000 },
    { key: 'notifyAmountB', type: 'number', label: 'Notification button 2', unit: 'ml', default: 500, min: 10, max: 2000 },
  ],

  TodayDial: WaterDial,
  TodayDetails: WaterDetails,
  screens: {
    history: { title: 'Water', component: WaterHistoryScreen },
  },

  async dailySummary(ctx, day) {
    const target = targetFor(ctx, day);
    const { total } = await totalFor(ctx, day.dateKey);
    return {
      value: total,
      target,
      unit: 'ml',
      short: `${formatMl(total)} / ${formatMl(target)}`,
    };
  },

  notifications: {
    categories: waterCategories,
    request: requestWaterReminders,
    onAction: (ctx, actionId) => onWaterAction(ctx, actionId),
  },
});
