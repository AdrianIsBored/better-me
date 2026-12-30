import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { Screen, Txt } from '@/core/ui/primitives';

import { STORIES } from './content/stories';
import { allReads } from './data';
import { StoryList } from './StoryList';

export function BibleStoriesScreen({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const read = useAsync(async () => new Set((await allReads(ctx)).map((r) => r.storyId)), [refresh]);

  if (!read) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;

  return (
    <Screen>
      <Txt variant="secondary">
        {STORIES.filter((s) => read.has(s.id)).length} of {STORIES.length} read
      </Txt>
      <StoryList read={read} />
    </Screen>
  );
}
