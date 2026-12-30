import { useState } from 'react';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { Button, Screen, Txt } from '@/core/ui/primitives';

import { recentWorkouts } from './data';
import { GYM_COLOR } from './GymCard';
import { WorkoutList } from './parts';

const PAGE = 30;

export function HistoryScreen({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const [limit, setLimit] = useState(PAGE);
  const workouts = useAsync(() => recentWorkouts(ctx, limit), [refresh, limit]);

  if (!workouts) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  if (!workouts.length) return <Screen><Txt variant="secondary">No finished workouts yet.</Txt></Screen>;

  return (
    <Screen>
      <WorkoutList workouts={workouts} />
      {workouts.length === limit ? (
        <Button title="Show more" kind="soft" color={GYM_COLOR} onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}
