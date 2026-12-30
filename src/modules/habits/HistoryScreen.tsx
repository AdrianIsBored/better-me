import { View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { addDays, dateKeyRange, weekday } from '@/core/time';
import { Card, Icon, Screen, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import { allHabits, doneBetween } from './data';
import { dayState, habitStreak, type DayState, type Habit } from './logic';

const STATE_LABEL: Record<DayState, string> = {
  done: 'done',
  partial: 'partly done',
  missed: 'not ticked',
  open: 'still to do',
  off: 'day off',
};

export function HistoryScreen({ ctx }: { ctx: ModuleContext }) {
  const refreshKey = useRefreshKey();
  const today = useToday();
  // Four calendar weeks, Sunday first, ending with this one.
  const first = addDays(today, -weekday(today) - 21);
  const data = useAsync(async () => {
    const habits = (await allHabits(ctx)).filter((h) => !h.archived && h.versions.length);
    return { habits, done: await doneBetween(ctx, '0000-01-01', today) };
  }, [refreshKey, today]);

  return (
    <Screen>
      <Txt variant="caption">Last four weeks. Filled means done, a dot is a day off.</Txt>
      {data && !data.habits.length ? <Txt variant="secondary">No habits yet.</Txt> : null}
      {data?.habits.map((h) => (
        <Grid key={h.id} habit={h} first={first} today={today} done={data.done} />
      ))}
    </Screen>
  );
}

function Grid({ habit, first, today, done }: { habit: Habit; first: string; today: string; done: Set<string> }) {
  const t = useTheme();
  const days = dateKeyRange(first, addDays(first, 27));
  const streak = habitStreak(habit, today, done);
  const fill: Record<DayState, string> = {
    done: habit.color,
    partial: `${habit.color}66`,
    missed: t.track,
    open: 'transparent',
    off: 'transparent',
  };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name={habit.icon as SFSymbol} size={17} color={habit.color} />
        <Txt variant="headline" style={{ flex: 1 }}>{habit.name}</Txt>
        {streak > 1 ? <Txt variant="caption">{`${streak} in a row`}</Txt> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xs }}>
        {days.map((d) => {
          const state = d > today ? null : dayState(habit, d, today, done);
          return (
            <View
              key={d}
              accessible={state != null}
              accessibilityLabel={state ? `${d}, ${STATE_LABEL[state]}` : undefined}
              style={{ width: `${100 / 7}%`, height: 24, alignItems: 'center', justifyContent: 'center' }}>
              {state === 'off' ? (
                <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: t.textTertiary }} />
              ) : state ? (
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 7,
                    backgroundColor: fill[state],
                    borderWidth: state === 'open' ? 1.5 : 0,
                    borderColor: habit.color,
                  }}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
