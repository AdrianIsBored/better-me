import { useState } from 'react';
import { View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { Button, Card, Group, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import { placeOf, READING_ORDER, SERIES } from './content/series';
import { VERSES } from './content/verses';
import { allReads, BIBLE_COLOR } from './data';
import { readingStreak, readOn, storyAfter, storyFor, verseFor } from './logic';
import { openStory, SeriesList } from './SeriesList';
import { SERIF } from './typography';

const NOTES_SHOWN = 3;

/** The Bible tab: today's verse and the next story first, then notes and every series. */
export function BiblePage({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const today = useToday();
  const [allNotes, setAllNotes] = useState(false);

  const data = useAsync(async () => {
    const reads = await allReads(ctx);
    const notes = await ctx.db.getAllAsync<{ storyId: string; note: string }>(
      'SELECT story_id AS storyId, note FROM bible_notes ORDER BY updated_at DESC',
      [],
    );
    const story = storyFor(READING_ORDER, reads, today);
    const storyDone = readOn(reads.filter((r) => r.storyId === story.id), today);
    return {
      story,
      storyDone,
      next: storyDone ? storyAfter(SERIES, reads, story.id) : null,
      readToday: readOn(reads, today),
      streak: readingStreak(reads, today),
      read: new Set(READING_ORDER.filter((s) => reads.some((r) => r.storyId === s.id)).map((s) => s.id)),
      notes: notes.flatMap((n) => {
        const story = READING_ORDER.find((s) => s.id === n.storyId);
        return story ? [{ story, text: n.note.trim().replace(/\s+/g, ' ') }] : [];
      }),
    };
  }, [refresh, today]);

  const verse = verseFor(today, VERSES);
  const notes = data ? (allNotes ? data.notes : data.notes.slice(0, NOTES_SHOWN)) : [];
  const next = data?.next;
  const more = data ? data.notes.length - notes.length : 0;

  return (
    <Screen title="Bible">
      <View style={{ gap: spacing.sm, paddingHorizontal: spacing.xs, paddingVertical: spacing.lg }}>
        <Txt style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 32 }}>{verse.text}</Txt>
        <Txt variant="caption">{verse.reference} · WEB</Txt>
      </View>

      {data ? (
        <>
          <Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm }}>
              <Txt variant="caption">{data.readToday ? 'Read today ✓' : data.read.size ? 'Continue' : 'Start here'}</Txt>
              {data.streak > 0 ? <Txt variant="caption">🔥 {data.streak}-day streak</Txt> : null}
            </View>
            <View style={{ gap: 2 }}>
              <Txt variant="title">{data.story.title}</Txt>
              <Txt variant="secondary">{data.story.reference}</Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm }}>
              <Txt variant="caption">{placeOf(data.story.id)}</Txt>
              <Txt variant="caption">{data.read.size} of {READING_ORDER.length} read</Txt>
            </View>
            <Button
              title={data.storyDone ? 'Read again' : 'Read'}
              kind={data.readToday ? 'soft' : 'primary'}
              color={BIBLE_COLOR}
              onPress={() => openStory(data.story.id)}
            />
            {next ? (
              <Button title={`Next: ${next.title}`} kind="plain" color={BIBLE_COLOR} onPress={() => openStory(next.id)} />
            ) : null}
          </Card>

          {notes.length > 0 ? (
            <>
              <SectionTitle>My notes</SectionTitle>
              <Group>
                {notes.map(({ story, text }, i) => (
                  <Row
                    key={story.id}
                    title={story.title}
                    subtitle={text.length > 80 ? `${text.slice(0, 80)}…` : text}
                    last={i === notes.length - 1 && more === 0}
                    onPress={() => openStory(story.id)}
                  />
                ))}
                {more > 0 ? <Row title={`Show ${more} more`} last onPress={() => setAllNotes(true)} badge={<View />} /> : null}
              </Group>
            </>
          ) : null}

          <SeriesList read={data.read} />
        </>
      ) : null}
    </Screen>
  );
}
