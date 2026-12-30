import type { ModuleContext, NotificationRequestContext } from '@/core/module';
import { Priority, type NotificationCandidate, type NotificationCategoryDef } from '@/core/notifications/types';
import { toDateKey } from '@/core/time';

import { READING_ORDER } from './content/series';
import { allReads, MODULE_ID, readUrl } from './data';
import { planReadingReminder, readOn, storyFor } from './logic';

export const BIBLE_CATEGORY = 'bible_reminder';
const SNOOZE_MIN = 30;

export const bibleCategories: NotificationCategoryDef[] = [
  { id: BIBLE_CATEGORY, actions: [{ id: 'snooze', title: `Snooze ${SNOOZE_MIN} min` }] },
];

export async function requestBibleReminders(ctx: NotificationRequestContext): Promise<NotificationCandidate[]> {
  const s = ctx.settings.all();
  if (!s.remindersEnabled) return [];
  const today = toDateKey(ctx.now);
  const reads = await allReads(ctx);
  const snoozeRaw = ctx.settings.getState<number | null>('snoozeUntil', null);

  const out: NotificationCandidate[] = [];
  for (const day of ctx.days) {
    const at = planReadingReminder({
      window: day.window,
      now: ctx.now,
      offsetMin: s.reminderOffsetMin as number,
      readToday: readOn(reads, day.dateKey),
      snoozeUntil: day.dateKey === today && snoozeRaw ? new Date(snoozeRaw) : null,
    });
    if (!at) continue;
    const story = storyFor(READING_ORDER, reads, day.dateKey);
    out.push({
      key: `bible:${day.dateKey}:read`,
      moduleId: MODULE_ID,
      fireAt: at,
      title: 'Today’s reading 📖',
      body: `${story.title} · ${story.reference}`,
      priority: Priority.high,
      categoryId: BIBLE_CATEGORY,
      data: { url: readUrl(story.id) },
    });
  }
  return out;
}

export async function onBibleAction(ctx: ModuleContext, actionId: string): Promise<void> {
  if (actionId === 'snooze') {
    await ctx.settings.setState('snoozeUntil', Date.now() + SNOOZE_MIN * 60_000);
    ctx.requestReschedule('snooze');
  }
}
