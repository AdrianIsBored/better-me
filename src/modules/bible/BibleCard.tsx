import { router, type Href } from 'expo-router';
import { useRef } from 'react';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { Txt } from '@/core/ui/primitives';
import { TodayRow } from '@/core/ui/TodayRow';

import { READING_ORDER } from './content/series';
import { VERSES } from './content/verses';
import { allReads, BIBLE_COLOR, readUrl } from './data';
import { readOn, storyFor, verseFor } from './logic';

/** Today's story to read; opened, the verse of the day. */
export function BibleCard({ ctx, dateKey, refreshKey, open, onToggle }: TodayCardProps) {
  const openedAt = useRef(0);
  const data = useAsync(async () => {
    const reads = await allReads(ctx);
    return { read: readOn(reads, dateKey), story: storyFor(READING_ORDER, reads, dateKey) };
  }, [dateKey, refreshKey]);
  const verse = verseFor(dateKey, VERSES);

  return (
    <TodayRow
      icon={data?.read ? 'checkmark.circle.fill' : 'book.fill'}
      color={BIBLE_COLOR}
      title="Bible"
      status={!data ? undefined : data.read ? 'Read today' : `${data.story.title} · ${data.story.reference}`}
      quick={
        data && !data.read
          ? {
              title: 'Read',
              accessibilityLabel: `Read ${data.story.title}`,
              onPress: () => {
                // A double tap must not open it twice.
                if (Date.now() - openedAt.current < 800) return;
                openedAt.current = Date.now();
                router.push(readUrl(data.story.id) as Href);
              },
            }
          : undefined
      }
      open={open}
      onToggle={onToggle}>
      <Txt>{verse.text}</Txt>
      <Txt variant="caption">{verse.reference}</Txt>
    </TodayRow>
  );
}
