import { useState } from 'react';
import { View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Group, ProgressBar, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';
import { gridStart } from '@/core/ui/yearGridLogic';

import {
  activeWorkout,
  finishedOn,
  gymDaySets,
  gymWeekdays,
  listRoutines,
  recentWorkouts,
  setGymDay,
  weekSessions,
} from './data';
import { GYM_COLOR } from './GymCard';
import { GymGrid } from './GymGrid';
import { count, sessionsText, TRAINING, weekdaysText } from './logic';
import { openScreen, shortDate, WorkoutList } from './parts';
import { StartOptions } from './StartOptions';

export function GymPage({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const today = useToday();
  /** After today's workout the ways to start another stay folded away. */
  const [another, setAnother] = useState(false);
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(today);
    return {
      training: day.dayTypes.includes(TRAINING),
      active: await activeWorkout(ctx),
      done: await finishedOn(ctx, today),
      routines: await listRoutines(ctx),
      week: await weekSessions(ctx, today),
      year: await gymDaySets(ctx, gridStart(today)),
      recent: await recentWorkouts(ctx, 5),
      weekdays: gymWeekdays(ctx),
      goal: ctx.settings.get('weeklyGoal') as number,
    };
  }, [refresh, today]);

  if (!data) return <Screen title="Gym"><Txt variant="secondary">Loading…</Txt></Screen>;
  const { training, active, done, week, year, recent, weekdays, goal } = data;

  return (
    <Screen title="Gym">
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <Txt variant="headline" style={{ flexShrink: 1 }}>
            {active ? 'Workout in progress' : done ? 'Workout done today' : training ? 'Today is a gym day' : 'Not a gym day'}
          </Txt>
          {done || active ? null : (
            <Button
              title={training ? 'Not today' : 'Gym today'}
              kind={training ? 'plain' : 'soft'}
              color={GYM_COLOR}
              onPress={() => {
                haptics.tap();
                void setGymDay(ctx, today, !training);
              }}
            />
          )}
        </View>
        {active ? (
          <>
            {active.date !== today ? (
              <Txt variant="caption">Unfinished from {shortDate(fromDateKey(active.date))}</Txt>
            ) : null}
            <Button title={`Continue ${active.name}`} color={GYM_COLOR} onPress={() => openScreen('workout')} />
          </>
        ) : done && !another ? (
          <>
            <Button title="View workout" kind="soft" color={GYM_COLOR} onPress={() => openScreen('workout', { id: String(done.id) })} />
            <Button title="Start another" kind="plain" color={GYM_COLOR} onPress={() => setAnother(true)} />
          </>
        ) : (
          <StartOptions
            ctx={ctx}
            routines={data.routines}
            onStarted={() => {
              setAnother(false);
              openScreen('workout');
            }}
          />
        )}
      </Card>

      <Card>
        <View style={{ gap: spacing.sm }}>
          <Txt variant="headline">{sessionsText(week.length, goal)}</Txt>
          <ProgressBar progress={week.length / goal} color={GYM_COLOR} />
          {week.length ? (
            <Txt variant="caption">{week.map((d) => fromDateKey(d).toLocaleDateString(undefined, { weekday: 'short' })).join(', ')}</Txt>
          ) : null}
        </View>
        <Txt variant="secondary">{count(year.size, 'gym day')} in the last year</Txt>
        <GymGrid ctx={ctx} today={today} sets={year} />
      </Card>

      {recent.length ? (
        <>
          <SectionTitle>Recent workouts</SectionTitle>
          <WorkoutList workouts={recent} />
        </>
      ) : null}

      <View style={{ marginTop: spacing.md }}>
        <Group>
          <Row title="Gym days" subtitle={weekdaysText(weekdays)} onPress={() => openScreen('days')} />
          <Row title="History" onPress={() => openScreen('history')} />
          <Row title="Routines" last onPress={() => openScreen('exercises')} />
        </Group>
      </View>
    </Screen>
  );
}
