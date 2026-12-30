/**
 * TEMPLATE MODULE — copy this folder to src/modules/<your_id>/ and follow
 * docs/ADDING_A_MODULE.md. It's a tiny "daily counter" that shows every
 * hook a module can use. It is NOT registered, so it never appears in the app.
 *
 * Find/replace: "template" → your id, "Template" → your name.
 */
import { useAsync } from '@/core/CoreProvider';
import type { Migration } from '@/core/db/types';
import { defineModule, type ModuleContext, type TodayCardProps } from '@/core/module';
import { Priority } from '@/core/notifications/types';
import { atTime, parseTime, toDateKey, type DateKey } from '@/core/time';
import { ProgressBar, Screen, Txt } from '@/core/ui/primitives';
import { TodayRow } from '@/core/ui/TodayRow';

const ID = 'template'; // lowercase, never change once shipped
const COLOR = '#8B7CF6';

// 1) Your own events (optional): other modules can listen without importing you.
declare module '@/core/events' {
  interface AppEvents {
    'template:counted': { count: number };
  }
}

// 2) Database: prefix tables with your id. Add migrations at the end, never edit old ones.
const migrations: Migration[] = [
  {
    version: 1,
    name: 'template entries',
    up: `CREATE TABLE template_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, ts INTEGER NOT NULL);`,
  },
];

async function countFor(ctx: ModuleContext, date: DateKey): Promise<number> {
  const r = await ctx.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM template_entries WHERE date = ?', [date]);
  return r?.n ?? 0;
}

async function addOne(ctx: ModuleContext) {
  const now = new Date();
  const date = toDateKey(now);
  await ctx.db.runAsync('INSERT INTO template_entries (date, ts) VALUES (?, ?)', [date, now.getTime()]);
  ctx.events.emit('template:counted', { count: await countFor(ctx, date) });
  ctx.progress.changed(ID, date); // ← refreshes Today, streaks, widget and reminders
}

// 3) Today row: one line with a quick button; what's inside shows when it is opened.
//    Re-query whenever refreshKey changes, settings included: read while drawing, they would never refresh.
function TemplateCard({ ctx, dateKey, refreshKey, open, onToggle }: TodayCardProps) {
  const data = useAsync(
    async () => ({ count: await countFor(ctx, dateKey), goal: ctx.settings.get('dailyGoal') as number }),
    [dateKey, refreshKey],
  );
  const { count, goal } = data ?? { count: 0, goal: 1 };
  return (
    <TodayRow
      icon="star.fill"
      color={COLOR}
      title="Template"
      status={`${count} of ${goal}`}
      quick={{ title: '+1', accessibilityLabel: 'Add one', onPress: () => void addOne(ctx) }}
      open={open}
      onToggle={onToggle}>
      <ProgressBar progress={count / goal} color={COLOR} />
    </TodayRow>
  );
}

// 4) Extra screens live at /m/template/<key>.
function DetailsScreen({ ctx }: { ctx: ModuleContext }) {
  void ctx;
  return (
    <Screen>
      <Txt>Details go here.</Txt>
    </Screen>
  );
}

export default defineModule({
  id: ID,
  name: 'Template',
  description: 'Example module — copy me.',
  icon: 'star.fill',
  color: COLOR,
  enabledByDefault: false,

  migrations,
  tables: ['template_entries'], // included in backups

  // 5) Settings: the settings screen is generated from this.
  settings: [
    { key: 'dailyGoal', type: 'number', label: 'Daily goal', default: 3, min: 1, max: 50 },
    { key: 'reminderTime', type: 'time', label: 'Reminder time', default: '18:00' },
    { key: 'remind', type: 'boolean', label: 'Remind me', default: true },
  ],

  TodayCard: TemplateCard,
  screens: { details: { title: 'Template', component: DetailsScreen } },

  // 6) Daily goal → Today ring, streaks and the widget.
  async dailySummary(ctx, day) {
    const value = await countFor(ctx, day.dateKey);
    const target = ctx.settings.get('dailyGoal') as number;
    return {
      value,
      target,
      unit: 'times',
      short: `${value} / ${target}`,
    };
  },

  // 7) Reminders: return candidates; the central scheduler decides what gets scheduled.
  notifications: {
    categories: [{ id: 'template_actions', actions: [{ id: 'done', title: 'Done ✓' }] }],
    async request(ctx) {
      if (!ctx.settings.get('remind')) return [];
      const time = parseTime(ctx.settings.get('reminderTime') as string);
      const goal = ctx.settings.get('dailyGoal') as number;
      const out = [];
      for (const day of ctx.days) {
        if (day.dateKey === toDateKey(ctx.now) && (await countFor(ctx, day.dateKey)) >= goal) continue;
        out.push({
          key: `${ID}:${day.dateKey}`,
          moduleId: ID,
          fireAt: atTime(day.dateKey, time),
          title: 'Template',
          body: 'Time to do the thing.',
          priority: Priority.normal,
          categoryId: 'template_actions',
        });
      }
      return out;
    },
    async onAction(ctx, actionId) {
      if (actionId === 'done') await addOne(ctx);
    },
  },

  // 8) Startup hook: listen to other modules' events or the schedule here.
  onInit(ctx) {
    ctx.events.on('day:awake', () => {
      /* e.g. prepare today's plan */
    });
  },
});
