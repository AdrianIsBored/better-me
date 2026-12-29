import { defineModule } from '@/core/module';

import { BibleCard } from './BibleCard';
import { BibleReadScreen } from './BibleReadScreen';
import { BibleStoriesScreen } from './BibleStoriesScreen';
import { VERSES } from './content/verses';
import { allReads, BIBLE_COLOR, bibleMigrations, MODULE_ID } from './data';
import { readOn, verseFor } from './logic';
import { bibleCategories, onBibleAction, requestBibleReminders } from './notifications';

export default defineModule({
  id: MODULE_ID,
  name: 'Bible',
  description: 'Well-known stories to read and a verse of the day.',
  icon: 'book.fill',
  color: BIBLE_COLOR,
  enabledByDefault: true,

  migrations: bibleMigrations,
  tables: ['bible_reads', 'bible_notes'],

  settings: [
    { key: 'remindersEnabled', type: 'boolean', label: 'Daily reading reminder', default: true },
    { key: 'reminderOffsetMin', type: 'number', label: 'Remind after wake-up', unit: 'min', default: 90, min: 0, max: 720, step: 15,
      help: 'Minutes after your day starts (your "I\'m up" tap, or your default wake time).',
      visibleIf: { key: 'remindersEnabled', equals: true } },
    { key: 'countInRing', type: 'boolean', label: 'Count reading in the daily ring', default: false },
  ],

  TodayCard: BibleCard,
  screens: {
    read: { title: 'Read', component: BibleReadScreen },
    stories: { title: 'Stories', component: BibleStoriesScreen },
  },

  async dailySummary(ctx, day) {
    if (!ctx.settings.get('countInRing')) return null;
    const value = readOn(await allReads(ctx), day.dateKey) ? 1 : 0;
    return { value, target: 1, unit: 'story', short: `${value} / 1 story` };
  },

  async widgetNote(_ctx, day) {
    const verse = verseFor(day.dateKey, VERSES);
    return { text: verse.text, caption: verse.reference };
  },

  notifications: {
    categories: bibleCategories,
    request: requestBibleReminders,
    onAction: (ctx, actionId) => onBibleAction(ctx, actionId),
  },
});
