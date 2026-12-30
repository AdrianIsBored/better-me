import { useState } from 'react';
import { View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { Button, Card, Group, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import { STORIES } from './content/stories';
import { VERSES } from './content/verses';
import { allReads, BIBLE_COLOR } from './data';
import { readingStreak, readOn, storyFor, verseFor } from './logic';
import { openStory, StoryList } from './StoryList';
import { SERIF } from './typography';

const NOTES_SHOWN = 3;

/** The Bible tab: today's verse and story first, then notes and every story. */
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
    return {
      story: storyFor(STORIES, reads, today),
      readToday: readOn(reads, today),
      streak: readingStreak(reads, today),
      read: new Set(reads.map((r) => r.storyId)),
      notes: notes.flatMap((n) => {
        const story = STORIES.find((s) => s.id === n.storyId);
        return story ? [{ story, text: n.note.trim().replace(/\s+/g, ' ') }] : [];
      }),
    };
  }, [refresh, today]);

  const verse = verseFor(today, VERSES);
  const notes = data ? (allNotes ? data.notes : data.notes.slice(0, NOTES_SHOWN)) : [];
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
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
              <Txt variant="caption" style={{ flexShrink: 1 }}>{data.readToday ? 'Read today ✓' : 'Today’s story'}</Txt>
              {data.streak > 0 ? <Txt variant="caption">🔥 {data.streak}-day streak</Txt> : null}
            </View>
            <View style={{ gap: 2 }}>
              <Txt variant="title">{data.story.title}</Txt>
              <Txt variant="secondary">{data.story.reference}</Txt>
            </View>
            <Button
              title={data.readToday ? 'Read again' : 'Read'}
              kind={data.readToday ? 'soft' : 'primary'}
              color={BIBLE_COLOR}
              onPress={() => openStory()}
            />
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

          <StoryList read={data.read} />
        </>
      ) : null}
    </Screen>
  );
}
