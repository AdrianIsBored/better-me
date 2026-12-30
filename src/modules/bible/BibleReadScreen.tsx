import { router, type Href, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, TextInput, View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { Button, Card, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';
import { fromDateKey, type DateKey } from '@/core/time';

import { placeOf, READING_ORDER, SERIES, seriesOf } from './content/series';
import type { Story } from './content/stories';
import { allReads, BIBLE_COLOR, markRead, noteFor, readUrl, saveNote, unmarkRead } from './data';
import { passageUrl, storyAfter, storyFor } from './logic';
import { SERIF } from './typography';

const longDate = (date: DateKey) => fromDateKey(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

export function BibleReadScreen({ ctx }: { ctx: ModuleContext }) {
  const params = useLocalSearchParams<{ story?: string }>();
  const refresh = useRefreshKey();
  const today = useToday();

  const data = useAsync(async () => {
    const reads = await allReads(ctx);
    const story = READING_ORDER.find((s) => s.id === params.story) ?? storyFor(READING_ORDER, reads, today);
    const lastRead = reads.filter((r) => r.storyId === story.id).at(-1)?.date;
    return {
      story,
      lastRead,
      readToday: lastRead === today,
      next: storyAfter(SERIES, reads, story.id),
      note: await noteFor(ctx, story.id),
    };
  }, [refresh, params.story, today]);

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  // Keyed so the note field resets when the story changes.
  return <StoryView key={data.story.id} ctx={ctx} {...data} />;
}

function StoryView({
  ctx,
  story,
  lastRead,
  readToday,
  next,
  note,
}: {
  ctx: ModuleContext;
  story: Story;
  lastRead?: DateKey;
  readToday: boolean;
  next: Story | null;
  note: string;
}) {
  const t = useTheme();
  const [draft, setDraft] = useState(note);
  const [saved, setSaved] = useState(note);
  const reading = { fontFamily: SERIF, fontSize: 19, lineHeight: 30 };

  const save = async () => {
    if (draft === saved) return;
    await saveNote(ctx, story.id, draft);
    setSaved(draft);
  };

  const undo = () => {
    if (!lastRead) return;
    if (readToday) return void unmarkRead(ctx, story.id, lastRead);
    // An earlier day can't be marked again, so ask first.
    Alert.alert('Undo this read?', `${story.title} will no longer count as read on ${longDate(lastRead)}. This can change your streak.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Undo read', style: 'destructive', onPress: () => void unmarkRead(ctx, story.id, lastRead) },
    ]);
  };

  // Leaving the screen mid-typing doesn't fire onBlur, so save then too.
  const unsaved = useRef<string | null>(null);
  useEffect(() => {
    unsaved.current = draft === saved ? null : draft;
  }, [draft, saved]);
  useEffect(
    () => () => {
      if (unsaved.current !== null) void saveNote(ctx, story.id, unsaved.current);
    },
    [ctx, story.id],
  );

  return (
    <Screen>
      <Txt variant="title">{story.title}</Txt>
      <View style={{ gap: 2 }}>
        <Txt variant="secondary">{story.reference}</Txt>
        <Txt variant="caption">{placeOf(story.id)}</Txt>
      </View>
      {story.retelling.split('\n\n').map((paragraph, i) => (
        <Txt key={i} style={reading}>{paragraph}</Txt>
      ))}

      <Card>
        <Txt style={[reading, { fontStyle: 'italic' }]}>{story.keyVerse.text}</Txt>
        <Txt variant="caption">{story.keyVerse.reference} · World English Bible</Txt>
      </Card>

      <Button
        title="Read the full passage"
        icon="arrow.up.right.square"
        kind="soft"
        color={BIBLE_COLOR}
        onPress={() => void Linking.openURL(passageUrl(story.passage)).catch(() => undefined)}
      />

      <SectionTitle>Reflect</SectionTitle>
      <Txt style={reading}>{story.question}</Txt>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onBlur={() => void save()}
        multiline
        placeholder="Private note (stays on this phone)"
        placeholderTextColor={t.textTertiary}
        style={{
          minHeight: 100,
          padding: spacing.md,
          borderRadius: radius.md,
          backgroundColor: t.card,
          color: t.text,
          fontSize: 16,
          textAlignVertical: 'top',
        }}
      />
      {draft !== saved ? <Button title="Save note" kind="soft" color={BIBLE_COLOR} onPress={() => void save()} /> : null}

      {readToday ? (
        <>
          <Txt variant="secondary" style={{ textAlign: 'center' }}>
            {next ? 'Read today ✓' : `Read today ✓ You’ve now read all ${READING_ORDER.length} stories.`}
          </Txt>
          {next ? (
            <Button
              title={`Next in ${seriesOf(next.id)?.title}: ${next.title}`}
              color={BIBLE_COLOR}
              onPress={() => router.replace(readUrl(next.id) as Href)}
            />
          ) : null}
        </>
      ) : (
        <>
          {lastRead ? (
            <Txt variant="secondary" style={{ textAlign: 'center' }}>Last read on {longDate(lastRead)}</Txt>
          ) : null}
          <Button
            title={lastRead ? 'Mark as read again' : 'Mark as read'}
            color={BIBLE_COLOR}
            onPress={() => void save().then(() => markRead(ctx, story.id))}
          />
        </>
      )}
      {lastRead ? (
        <Button
          title={readToday ? 'Undo read' : `Undo read on ${longDate(lastRead)}`}
          kind="plain"
          color={BIBLE_COLOR}
          onPress={undo}
        />
      ) : null}
    </Screen>
  );
}
