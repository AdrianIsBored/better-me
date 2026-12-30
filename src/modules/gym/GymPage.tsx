import { View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { Chip } from '@/core/ui/Chip';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Group, ProgressBar, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import {
  activeWorkout,
  finishedOn,
  gymWeekdays,
  listRoutines,
  recentWorkouts,
  setGymDay,
  setGymWeekdays,
  weekSessions,
} from './data';
import { GYM_COLOR } from './GymCard';
import { GymGrid } from './GymGrid';
import { TRAINING } from './logic';
import { openScreen, shortDate } from './parts';
import { StartOptions } from './StartOptions';

/** Monday first; numbers are JS weekdays. */
const WEEK: [number, string, string][] = [
  [1, 'M', 'Monday'],
  [2, 'T', 'Tuesday'],
  [3, 'W', 'Wednesday'],
  [4, 'T', 'Thursday'],
  [5, 'F', 'Friday'],
  [6, 'S', 'Saturday'],
  [0, 'S', 'Sunday'],
];

export function GymPage({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const today = useToday();
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(today);
    return {
      training: day.dayTypes.includes(TRAINING),
      active: await activeWorkout(ctx),
      done: await finishedOn(ctx, today),
      routines: await listRoutines(ctx),
      week: await weekSessions(ctx, today),
      recent: await recentWorkouts(ctx, 5),
    };
  }, [refresh, today]);

  if (!data) return <Screen title="Gym"><Txt variant="secondary">Loading…</Txt></Screen>;
  const { training, active, done, week, recent } = data;
  const goal = ctx.settings.get('weeklyGoal') as number;
  const days = gymWeekdays(ctx);

  return (
    <Screen title="Gym">
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <Txt variant="headline" style={{ flexShrink: 1 }}>{done ? 'Workout done today' : training ? 'Today is a gym day' : 'Not a gym day'}</Txt>
          {done ? null : (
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
        ) : (
          <StartOptions ctx={ctx} routines={data.routines} onStarted={() => openScreen('workout')} />
        )}
      </Card>

      <GymGrid ctx={ctx} today={today} refresh={refresh} />

      <Card>
        <Txt variant="headline">
          {week.length} / {goal} sessions this week
        </Txt>
        <ProgressBar progress={week.length / goal} color={GYM_COLOR} />
        {week.length ? (
          <Txt variant="caption">
            {week.map((d) => fromDateKey(d).toLocaleDateString(undefined, { weekday: 'short' })).join(' · ')}
          </Txt>
        ) : null}
      </Card>

      <Card>
        <Txt variant="headline">Gym days</Txt>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {WEEK.map(([n, letter, name]) => (
            <Chip
              key={n}
              label={letter}
              accessibilityLabel={name}
              fill
              color={GYM_COLOR}
              selected={days.includes(n)}
              onPress={() => void setGymWeekdays(ctx, days.includes(n) ? days.filter((d) => d !== n) : [...days, n])}
            />
          ))}
        </View>
        {days.length === 0 ? (
          <Txt variant="caption">None chosen. Tap the days you go, or use “Gym today” as you go.</Txt>
        ) : null}
      </Card>

      {recent.length ? (
        <>
          <SectionTitle>Recent workouts</SectionTitle>
          <Group>
            {recent.map((w, i) => (
              <Row
                key={w.id}
                title={w.name}
                subtitle={w.sets ? `${shortDate(fromDateKey(w.date))} · ${w.exercises} exercises · ${w.sets} sets` : shortDate(fromDateKey(w.date))}
                last={i === recent.length - 1}
                onPress={() => openScreen('workout', { id: String(w.id) })}
              />
            ))}
          </Group>
        </>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button title="History" kind="soft" color={GYM_COLOR} style={{ flex: 1 }} onPress={() => openScreen('history')} />
        <Button title="Routines" kind="soft" color={GYM_COLOR} style={{ flex: 1 }} onPress={() => openScreen('exercises')} />
      </View>
    </Screen>
  );
}
