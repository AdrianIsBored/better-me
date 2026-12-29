import { router } from 'expo-router';
import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { spacing } from '@/core/theme';
import { Button, Card, Icon, Txt } from '@/core/ui/primitives';

import { STORIES } from './content/stories';
import { VERSES } from './content/verses';
import { allReads, BIBLE_COLOR, MODULE_ID } from './data';
import { readingStreak, readOn, storyFor, verseFor } from './logic';
import { SERIF } from './typography';

export function BibleCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const data = useAsync(async () => {
    const reads = await allReads(ctx);
    return {
      story: storyFor(STORIES, reads, dateKey),
      read: readOn(reads, dateKey),
      streak: readingStreak(reads, dateKey),
    };
  }, [dateKey, refreshKey]);

  const verse = verseFor(dateKey, VERSES);
  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name="book.fill" size={20} color={BIBLE_COLOR} />
        <Txt variant="headline" style={{ flex: 1 }}>Bible</Txt>
        <Txt variant="caption">🔥 {data.streak} day reading streak</Txt>
      </View>
      <View style={{ gap: spacing.xs }}>
        <Txt style={{ fontFamily: SERIF, fontSize: 18, lineHeight: 26 }}>{verse.text}</Txt>
        <Txt variant="caption">{verse.reference} · WEB</Txt>
      </View>
      <View style={{ gap: 2 }}>
        <Txt variant="caption">{data.read ? 'Read today ✓' : 'Today’s story'}</Txt>
        <Txt variant="headline">{data.story.title}</Txt>
        <Txt variant="secondary">{data.story.reference}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          title={data.read ? 'Read again' : 'Read'}
          color={BIBLE_COLOR}
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'read' } })}
        />
        <Button
          title="All stories"
          kind="soft"
          color={BIBLE_COLOR}
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'stories' } })}
        />
      </View>
    </Card>
  );
}
