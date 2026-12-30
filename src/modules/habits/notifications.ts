import type { ModuleContext, NotificationRequestContext } from '@/core/module';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from '@/core/notifications/types';
import { addDays, toDateKey, type DateKey } from '@/core/time';

import { checksFor, MODULE_ID, setChecked } from './data';
import { planReminders, SLOT_LABEL, SLOTS, type Slot } from './logic';

export const HABITS_CATEGORY = 'habits_reminder';
const SNOOZE_MIN = 20;
const FOLLOW_UP_MIN = 20;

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
  followup_at: number | null;
}

export async function requestHabitReminders(ctx: NotificationRequestContext): Promise<NotificationCandidate[]> {
  const s = ctx.settings.all();
  if (!s.remindersEnabled) return [];
  await ctx.db.runAsync('DELETE FROM habits_reminders WHERE date < ?', [addDays(toDateKey(ctx.now), -2)]);

  const { quietStart, quietEnd, intensity } = ctx.core();
  const followUps = s.followUp && intensity !== 'gentle';
  const now = ctx.now.getTime();
  const tomorrow = addDays(toDateKey(ctx.now), 1);
  // Yesterday too: its evening can run past midnight, or have been snoozed past it.
  const yesterday = await ctx.schedule.getDayInfo(addDays(toDateKey(ctx.now), -1));
  const out: NotificationCandidate[] = [];
  for (const day of [yesterday, ...ctx.days]) {
    const open = (await checksFor(ctx, day.dateKey)).filter((c) => !c.done && !c.habit.archived);
    const rows = await ctx.db.getAllAsync<ReminderRow>(
      'SELECT slot, planned_at, snooze_until, followup_at FROM habits_reminders WHERE date = ?',
      [day.dateKey],
    );
    const bySlot = (slot: Slot) => open.filter((c) => c.slot === slot);
    const stored = (column: 'planned_at' | 'snooze_until' | 'followup_at') =>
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
      // Only up to tomorrow, to leave room under the shared cap.
      followUpMin: followUps && day.dateKey <= tomorrow ? FOLLOW_UP_MIN : undefined,
      followedUp: stored('followup_at'),
    });

    for (const slot of SLOTS) {
      const row = rows.find((r) => r.slot === slot);
      // A time that has passed was sent, so it stays; one still ahead is replaced, or forgotten if no longer planned.
      const time = (followUp: boolean, old: number | null = null) =>
        reminders.find((r) => r.slot === slot && !!r.followUp === followUp)?.at.getTime() ?? (old != null && old <= now ? old : null);
      const planned = time(false, row?.planned_at);
      const followUp = time(true, row?.followup_at);
      if (planned === (row?.planned_at ?? null) && followUp === (row?.followup_at ?? null)) continue;
      // Written straight to our table: a settings write would trigger another re-plan.
      await ctx.db.runAsync(
        `INSERT INTO habits_reminders (date, slot, planned_at, followup_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(date, slot) DO UPDATE SET planned_at = excluded.planned_at, followup_at = excluded.followup_at`,
        [day.dateKey, slot, planned, followUp],
      );
    }

    for (const r of reminders) {
      const checks = bySlot(r.slot);
      out.push({
        key: `habits:${day.dateKey}:${r.slot}${r.followUp ? ':followup' : ''}`,
        moduleId: MODULE_ID,
        fireAt: r.at,
        ignoreQuietHours: r.snoozed,
        title: r.followUp ? `Still to do: ${r.slot} routine` : `${SLOT_LABEL[r.slot]} routine`,
        body: s.showNames ? checks.map((c) => c.habit.name).join(', ') : 'A few things left to check off.',
        priority: r.followUp ? Priority.low : Priority.normal,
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
