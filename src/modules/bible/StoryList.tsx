import { router } from 'expo-router';
import { Fragment } from 'react';

import { Group, Icon, Row, SectionTitle } from '@/core/ui/primitives';

import { STORIES, type Testament } from './content/stories';
import { BIBLE_COLOR, MODULE_ID } from './data';

const SECTIONS: { testament: Testament; title: string }[] = [
  { testament: 'new', title: 'New Testament' },
  { testament: 'old', title: 'Old Testament' },
];

/** Opens a story, or today's when no id is given. */
export const openStory = (story?: string) =>
  router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'read', ...(story ? { story } : {}) } });

export function StoryList({ read }: { read: ReadonlySet<string> }) {
  return SECTIONS.map(({ testament, title }) => {
    const stories = STORIES.filter((s) => s.testament === testament);
    return (
      <Fragment key={testament}>
        <SectionTitle>{title}</SectionTitle>
        <Group>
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
        </Group>
      </Fragment>
    );
  });
}
