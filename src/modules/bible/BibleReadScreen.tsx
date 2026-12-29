import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, TextInput } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { Button, Card, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { toDateKey } from '@/core/time';

import { STORIES, type Story } from './content/stories';
import { allReads, BIBLE_COLOR, markRead, MODULE_ID, noteFor, saveNote } from './data';
import { passageUrl, readOn, storyFor } from './logic';
import { SERIF } from './typography';

export function BibleReadScreen({ ctx }: { ctx: ModuleContext }) {
  const params = useLocalSearchParams<{ story?: string }>();
  const refresh = useRefreshKey();
  const today = toDateKey(new Date());

  const data = useAsync(async () => {
    const reads = await allReads(ctx);
    const story = STORIES.find((s) => s.id === params.story) ?? storyFor(STORIES, reads, today);
    return {
      story,
      readToday: readOn(reads.filter((r) => r.storyId === story.id), today),
      note: await noteFor(ctx, story.id),
    };
  }, [refresh, params.story, today]);

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  // Keyed so the note field resets when the story changes.
  return <StoryView key={data.story.id} ctx={ctx} {...data} />;
}

function StoryView({ ctx, story, readToday, note }: { ctx: ModuleContext; story: Story; readToday: boolean; note: string }) {
  const t = useTheme();
  const [draft, setDraft] = useState(note);
  const [saved, setSaved] = useState(note);
  const reading = { fontFamily: SERIF, fontSize: 19, lineHeight: 30 };

  const save = async () => {
    if (draft === saved) return;
    await saveNote(ctx, story.id, draft);
    setSaved(draft);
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
      <Txt variant="secondary">{story.reference}</Txt>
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

      <Button
        title={readToday ? 'Read today ✓' : 'Mark as read'}
        color={BIBLE_COLOR}
        disabled={readToday}
        onPress={() => void save().then(() => markRead(ctx, story.id))}
      />
      <Button
        title="All stories"
        kind="plain"
        color={BIBLE_COLOR}
        onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'stories' } })}
      />
    </Screen>
  );
}
