import { router } from 'expo-router';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { Group, Icon, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';

import { STORIES, type Testament } from './content/stories';
import { allReads, BIBLE_COLOR, MODULE_ID } from './data';

const SECTIONS: { testament: Testament; title: string }[] = [
  { testament: 'new', title: 'New Testament' },
  { testament: 'old', title: 'Old Testament' },
];

export function BibleStoriesScreen({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const read = useAsync(async () => new Set((await allReads(ctx)).map((r) => r.storyId)), [refresh]);

  if (!read) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;

  return (
    <Screen>
      <Txt variant="secondary">
        {STORIES.filter((s) => read.has(s.id)).length} of {STORIES.length} read
      </Txt>
      {SECTIONS.map((section) => {
        const stories = STORIES.filter((s) => s.testament === section.testament);
        return [
          <SectionTitle key={`${section.testament}-title`}>{section.title}</SectionTitle>,
          <Group key={section.testament}>
            {stories.map((s, i) => (
              <Row
                key={s.id}
                title={s.title}
                subtitle={s.reference}
                last={i === stories.length - 1}
                right={read.has(s.id) ? <Icon name="checkmark.circle.fill" size={18} color={BIBLE_COLOR} /> : undefined}
                onPress={() =>
                  router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'read', story: s.id } })
                }
              />
            ))}
          </Group>,
        ];
      })}
    </Screen>
  );
}
