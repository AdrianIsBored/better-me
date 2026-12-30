import { useState } from 'react';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { fromDateKey } from '@/core/time';
import { Button, Group, Row, Screen, Txt } from '@/core/ui/primitives';

import { recentWorkouts } from './data';
import { GYM_COLOR } from './GymCard';
import { openScreen, shortDate } from './parts';

const PAGE = 30;

export function HistoryScreen({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const [limit, setLimit] = useState(PAGE);
  const workouts = useAsync(() => recentWorkouts(ctx, limit), [refresh, limit]);

  if (!workouts) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  if (!workouts.length) return <Screen><Txt variant="secondary">No finished workouts yet.</Txt></Screen>;

  return (
    <Screen>
      <Group>
        {workouts.map((w, i) => (
          <Row
            key={w.id}
            title={w.name}
            subtitle={w.sets ? `${shortDate(fromDateKey(w.date))} · ${w.exercises} exercises · ${w.sets} sets` : shortDate(fromDateKey(w.date))}
            last={i === workouts.length - 1}
            onPress={() => openScreen('workout', { id: String(w.id) })}
          />
        ))}
      </Group>
      {workouts.length === limit ? (
        <Button title="Show more" kind="soft" color={GYM_COLOR} onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}
