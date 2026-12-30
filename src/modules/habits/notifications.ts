import type { ModuleContext, NotificationRequestContext } from '@/core/module';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from '@/core/notifications/types';
import { addDays, toDateKey, type DateKey } from '@/core/time';

import { checksFor, MODULE_ID, setChecked } from './data';
import { planReminders, SLOT_LABEL, SLOTS, type Slot } from './logic';

export const HABITS_CATEGORY = 'habits_reminder';
const SNOOZE_MIN = 20;

export const habitsCategories: NotificationCategoryDef[] = [
  {
    id: HABITS_CATEGORY,
    actions: [
      { id: 'done', title: 'Done' },
      { id: 'snooze', title: `Snooze ${SNOOZE_MIN} min` },
    ],
  },
];

interface ReminderRow {
  slot: Slot;
  planned_at: number | null;
  snooze_until: number | null;
}

export async function requestHabitReminders(ctx: NotificationRequestContext): Promise<NotificationCandidate[]> {
  const s = ctx.settings.all();
  if (!s.remindersEnabled) return [];
  await ctx.db.runAsync('DELETE FROM habits_reminders WHERE date < ?', [addDays(toDateKey(ctx.now), -2)]);

  const { quietStart, quietEnd } = ctx.core();
  // Yesterday too: its evening can run past midnight, or have been snoozed past it.
  const yesterday = await ctx.schedule.getDayInfo(addDays(toDateKey(ctx.now), -1));
  const out: NotificationCandidate[] = [];
  for (const day of [yesterday, ...ctx.days]) {
    const open = (await checksFor(ctx, day.dateKey)).filter((c) => !c.done);
    const rows = await ctx.db.getAllAsync<ReminderRow>(
      'SELECT slot, planned_at, snooze_until FROM habits_reminders WHERE date = ?',
      [day.dateKey],
    );
    const bySlot = (slot: Slot) => open.filter((c) => c.slot === slot);
    const stored = (column: 'planned_at' | 'snooze_until') =>
      Object.fromEntries(rows.map((r) => [r.slot, r[column] ?? undefined]));

    const reminders = planReminders({
      window: day.window,
      now: ctx.now,
      morningAfterMin: s.morningAfterMin as number,
      eveningBeforeMin: s.eveningBeforeMin as number,
      due: { morning: bySlot('morning').length, evening: bySlot('evening').length },
      snoozeUntil: stored('snooze_until'),
      planned: stored('planned_at'),
      quiet: { start: quietStart, end: quietEnd },
    });

    for (const r of reminders) {
      // Written straight to our table: a settings write would trigger another re-plan.
      await ctx.db.runAsync(
        `INSERT INTO habits_reminders (date, slot, planned_at) VALUES (?, ?, ?)
         ON CONFLICT(date, slot) DO UPDATE SET planned_at = excluded.planned_at`,
        [day.dateKey, r.slot, r.at.getTime()],
      );
      const checks = bySlot(r.slot);
      out.push({
        key: `habits:${day.dateKey}:${r.slot}`,
        moduleId: MODULE_ID,
        fireAt: r.at,
        ignoreQuietHours: r.snoozed,
        title: `${SLOT_LABEL[r.slot]} routine`,
        body: s.showNames ? checks.map((c) => c.habit.name).join(', ') : 'A few things left to check off.',
        priority: Priority.normal,
        categoryId: HABITS_CATEGORY,
        data: { url: '/', date: day.dateKey, slot: r.slot, habitIds: checks.map((c) => c.habit.id) },
      });
    }
  }
  return out;
}

export async function onHabitsAction(
  ctx: ModuleContext,
  actionId: string,
  data: Record<string, unknown>,
  now = new Date(),
): Promise<void> {
  // The notification's own date and slot, which may be yesterday.
  const date = data.date as DateKey | undefined;
  const slot = data.slot as Slot | undefined;
  if (!date || !slot || !SLOTS.includes(slot)) return;

  if (actionId === 'snooze') {
    await ctx.db.runAsync(
      `INSERT INTO habits_reminders (date, slot, snooze_until) VALUES (?, ?, ?)
       ON CONFLICT(date, slot) DO UPDATE SET snooze_until = excluded.snooze_until`,
      [date, slot, now.getTime() + SNOOZE_MIN * 60_000],
    );
    ctx.requestReschedule('snooze');
    return;
  }
  if (actionId !== 'done') return;
  const listed = Array.isArray(data.habitIds) ? (data.habitIds as number[]) : [];
  const checks = (await checksFor(ctx, date))
    .filter((c) => c.slot === slot && listed.includes(c.habit.id))
    .map((c) => ({ habitId: c.habit.id, slot }));
  await setChecked(ctx, checks, date, true, { source: 'notification', now });
}
