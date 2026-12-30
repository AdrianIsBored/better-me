import { computeDayWindow } from '@/core/schedule/dayWindow';
import { addDays } from '@/core/time';

import { placeOf, READING_ORDER, SERIES } from '../content/series';
import { STORIES } from '../content/stories';
import { VERSES } from '../content/verses';
import { passageUrl, planReadingReminder, readingStreak, storyAfter, storyFor, verseFor, type ReadRecord } from '../logic';

const DAY = '2026-12-30';
const window = computeDayWindow({ dateKey: DAY, wokeAt: null, defaultWake: '08:00', bedtime: '22:30' });
const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m);
const read = (storyId: string, date: string, ts = 0): ReadRecord => ({ storyId, date, ts });

describe('verse of the day', () => {
  it('uses every verse once before repeating, including across future dates', () => {
    for (const start of [DAY, '2025-03-01', '2031-07-15']) {
      const seen = new Set(VERSES.map((_, i) => verseFor(addDays(start, i), VERSES).reference));
      expect(seen.size).toBe(VERSES.length);
    }
    expect(verseFor(DAY, VERSES)).toBe(verseFor(DAY, VERSES));
    expect(verseFor(addDays(DAY, VERSES.length), VERSES)).toBe(verseFor(DAY, VERSES));
  });
});

describe('today’s story', () => {
  const [a, b] = READING_ORDER;

  it('is the first unread, and stays for the rest of the day once read', () => {
    expect(storyFor(READING_ORDER, [], DAY).id).toBe(a.id);
    expect(storyFor(READING_ORDER, [read(a.id, DAY)], DAY).id).toBe(a.id);
    expect(storyFor(READING_ORDER, [read(a.id, DAY)], addDays(DAY, 1)).id).toBe(b.id);
  });

  it('fills gaps left by reading out of order', () => {
    expect(storyFor(READING_ORDER, [read(b.id, '2026-12-01')], DAY).id).toBe(a.id);
  });

  it('cycles again after all are read', () => {
    const all = READING_ORDER.map((s, i) => read(s.id, '2026-12-01', i));
    expect(storyFor(READING_ORDER, all, DAY).id).toBe(a.id);
    expect(storyFor(READING_ORDER, [...all, read(a.id, '2026-12-02', 100)], DAY).id).toBe(b.id);
  });

  it('gives a different story each day, in series order, for a whole round', () => {
    const reads: ReadRecord[] = [];
    const days = READING_ORDER.map((_, i) => addDays(DAY, i));
    const ids = days.map((d, i) => {
      const { id } = storyFor(READING_ORDER, reads, d);
      reads.push(read(id, d, i));
      return id;
    });
    expect(ids).toEqual(READING_ORDER.map((s) => s.id));
  });
});

describe('what comes after a story', () => {
  const after = (id: string, ...ids: string[]) => storyAfter(SERIES, ids.map((x, i) => read(x, DAY, i)), id)?.id;

  it('stays in the series, picks up skipped stories, then moves to the first unread', () => {
    expect(after('sermon-on-the-mount', 'sermon-on-the-mount')).toBe('good-samaritan');
    expect(after('sermon-on-the-mount', 'good-samaritan', 'sermon-on-the-mount')).toBe('prodigal-son');
    expect(after('prodigal-son', 'prodigal-son')).toBe('sermon-on-the-mount');
    expect(after('road-to-damascus', 'pentecost', 'road-to-damascus')).toBe('birth-of-jesus');
  });

  it('is nothing once every story has been read', () => {
    expect(after('jonah', ...READING_ORDER.map((s) => s.id))).toBeUndefined();
  });
});

describe('reading streak', () => {
  it('counts back from today, or from yesterday while today is open', () => {
    const reads = [read('x', '2026-12-28'), read('y', '2026-12-29')];
    expect(readingStreak(reads, DAY)).toBe(2);
    expect(readingStreak([...reads, read('z', DAY)], DAY)).toBe(3);
    expect(readingStreak(reads, '2027-01-01')).toBe(0);
  });
});

describe('reading reminder', () => {
  const base = { window, now: at(7), offsetMin: 90, readToday: false, snoozeUntil: null };

  it('fires after the window starts, unless already read or past', () => {
    expect(planReadingReminder(base)).toEqual(at(9, 30));
    expect(planReadingReminder({ ...base, readToday: true })).toBeNull();
    expect(planReadingReminder({ ...base, now: at(10) })).toBeNull();
  });

  it('follows the "I’m up" tap', () => {
    const tapped = computeDayWindow({ dateKey: DAY, wokeAt: at(11).getTime(), defaultWake: '08:00', bedtime: '22:30' });
    expect(planReadingReminder({ ...base, window: tapped })).toEqual(at(12, 30));
  });

  it('stays inside the day window', () => {
    expect(planReadingReminder({ ...base, offsetMin: 5000 })).toEqual(at(22, 15));
  });

  it('honours a snooze, but not past the end of the day', () => {
    expect(planReadingReminder({ ...base, now: at(9, 30), snoozeUntil: at(10) })).toEqual(at(10));
    expect(planReadingReminder({ ...base, now: at(22), snoozeUntil: at(22, 45) })).toBeNull();
  });
});

describe('content', () => {
  it('series: every story in exactly one, New Testament first', () => {
    expect(READING_ORDER.map((s) => s.id).sort()).toEqual(STORIES.map((s) => s.id).sort());
    expect(new Set(SERIES.map((s) => s.id)).size).toBe(SERIES.length);
    for (const s of SERIES) {
      expect(new Set(s.stories.map((x) => x.testament)).size).toBe(1);
      expect(s.stories.length).toBeGreaterThanOrEqual(2);
      expect(s.stories.length).toBeLessThanOrEqual(6);
    }
    expect(READING_ORDER.findIndex((s) => s.testament === 'old')).toBe(22);
    expect(placeOf('good-samaritan')).toBe('Parables and teaching · 2 of 3');
  });

  it('stories: about 30, mostly New Testament first, unique and complete', () => {
    expect(new Set(STORIES.map((s) => s.id)).size).toBe(STORIES.length);
    expect(STORIES.filter((s) => s.testament === 'new')).toHaveLength(22);
    expect(STORIES.filter((s) => s.testament === 'old')).toHaveLength(8);
    expect(STORIES.findIndex((s) => s.testament === 'old')).toBe(22);
    for (const s of STORIES) {
      for (const v of [s.id, s.title, s.reference, s.question, s.keyVerse.text, s.keyVerse.reference]) {
        expect(v.trim()).not.toBe('');
      }
      const words = s.retelling.split(/\s+/).length;
      expect(words).toBeGreaterThanOrEqual(150);
      expect(words).toBeLessThanOrEqual(250);
      expect(passageUrl(s.passage)).toMatch(/\/206\/[1-9A-Z]{3}\.\d+(\.\d+-\d+)?\.WEB$/);
    }
  });

  it('verses: about 60, unique, short enough for a widget', () => {
    expect(VERSES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(VERSES.map((v) => v.reference)).size).toBe(VERSES.length);
    for (const v of VERSES) {
      expect(v.text.trim()).not.toBe('');
      expect(v.text.length).toBeLessThanOrEqual(160);
    }
  });
});
