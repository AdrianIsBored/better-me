import { router, type Href } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { spacing, useTheme } from '@/core/theme';
import { haptics } from '@/core/ui/haptics';
import { Group, Icon, Row, SectionTitle, Txt } from '@/core/ui/primitives';

import { SERIES, type Series } from './content/series';
import type { Testament } from './content/stories';
import { BIBLE_COLOR, readUrl } from './data';

const SECTIONS: { testament: Testament; title: string }[] = [
  { testament: 'new', title: 'New Testament' },
  { testament: 'old', title: 'Old Testament' },
];

export const openStory = (storyId: string) => router.push(readUrl(storyId) as Href);

/** One line per series; tapping it shows its stories underneath. */
export function SeriesList({ read }: { read: ReadonlySet<string> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return SECTIONS.map(({ testament, title }) => {
    const list = SERIES.filter((s) => s.stories[0].testament === testament);
    return (
      <Fragment key={testament}>
        <SectionTitle>{title}</SectionTitle>
        <Group>
          {list.map((s, i) => (
            <SeriesRow
              key={s.id}
              series={s}
              read={read}
              open={openId === s.id}
              last={i === list.length - 1}
              onToggle={() => setOpenId(openId === s.id ? null : s.id)}
            />
          ))}
        </Group>
      </Fragment>
    );
  });
}

function SeriesRow({
  series: { title, stories },
  read,
  open,
  last,
  onToggle,
}: {
  series: Series;
  read: ReadonlySet<string>;
  open: boolean;
  last: boolean;
  onToggle: () => void;
}) {
  const t = useTheme();
  const done = stories.filter((s) => read.has(s.id)).length;
  const progress = `${done} of ${stories.length}`;
  return (
    <View style={last ? null : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.separator }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${progress} read`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptics.tick();
          onToggle();
        }}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          backgroundColor: pressed ? t.cardPressed : undefined,
        })}>
        <Txt style={{ flex: 1, fontWeight: open ? '600' : '400' }}>{title}</Txt>
        {done === stories.length ? <Icon name="checkmark.circle.fill" size={18} color={BIBLE_COLOR} /> : null}
        <Txt variant="secondary">{progress}</Txt>
        <Icon name={open ? 'chevron.up' : 'chevron.down'} size={13} color={t.textTertiary} />
      </Pressable>
      {open ? (
        <View style={{ paddingLeft: spacing.lg, paddingBottom: spacing.sm }}>
          {stories.map((s, i) => (
            <Row
              key={s.id}
              title={s.title}
              subtitle={s.reference}
              last={i === stories.length - 1}
              accessibilityLabel={`${s.title}, ${s.reference}${read.has(s.id) ? ', read' : ''}`}
              badge={read.has(s.id) ? <Icon name="checkmark.circle.fill" size={18} color={BIBLE_COLOR} /> : undefined}
              onPress={() => openStory(s.id)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
