import { useState } from 'react';
import { View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { fromDateKey, type DateKey } from '@/core/time';
import { Chip } from '@/core/ui/Chip';
import { Card, Icon, Screen, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';
import { CheckButton } from '@/core/ui/wheels';
import { YearGrid } from '@/core/ui/YearGrid';
import { gridStart } from '@/core/ui/yearGridLogic';

import { allHabits, doneBetween, setChecked } from './data';
import { dayText, editableChecks, habitLevels, habitStreak, SLOT_LABEL, type Habit } from './logic';

const dateText = (date: DateKey) =>
  fromDateKey(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** One habit's year at a time. Tap a day to see or correct it. */
export function HistoryScreen({ ctx }: { ctx: ModuleContext }) {
  const refreshKey = useRefreshKey();
  const today = useToday();
  const [picked, setPicked] = useState<number | null>(null);
  const data = useAsync(async () => {
    const habits = (await allHabits(ctx)).filter((h) => !h.archived && h.versions.length);
    return { habits, done: await doneBetween(ctx, '0000-01-01', today) };
  }, [refreshKey, today]);

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  const habit = data.habits.find((h) => h.id === picked) ?? data.habits[0];
  if (!habit) return <Screen><Txt variant="secondary">No habits yet.</Txt></Screen>;

  return (
    <Screen>
      {data.habits.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {data.habits.map((h) => (
            <Chip key={h.id} label={h.name} selected={h.id === habit.id} color={h.color} onPress={() => setPicked(h.id)} />
          ))}
        </View>
      ) : null}
      <HabitYear ctx={ctx} habit={habit} today={today} done={data.done} />
    </Screen>
  );
}

function HabitYear({ ctx, habit, today, done }: { ctx: ModuleContext; habit: Habit; today: DateKey; done: Set<string> }) {
  const streak = habitStreak(habit, today, done);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name={habit.icon as SFSymbol} size={17} color={habit.color} />
        <Txt variant="headline" style={{ flex: 1 }}>{habit.name}</Txt>
        {streak > 1 ? <Txt variant="caption">{`${streak} in a row`}</Txt> : null}
      </View>
      <YearGrid
        today={today}
        levels={habitLevels(habit, gridStart(today), today, done)}
        isOff={(date) => ['day off', 'not started yet'].includes(dayText(habit, date, today, done))}
        color={habit.color}
        label={`${habit.name}, last year`}
        describe={(date) => `${dateText(date)} · ${dayText(habit, date, today, done)}`}
        hint="Filled means done, faint means a day off. Tap a day to see or correct it.">
        {(date) =>
          editableChecks(habit, date, done).map((c) => (
            <CheckButton
              key={c.slot}
              checked={c.done}
              color={habit.color}
              size={28}
              accessibilityLabel={`${habit.name}, ${c.slot}, ${dateText(date)}`}
              onPress={() => void setChecked(ctx, [{ habitId: habit.id, slot: c.slot }], date, !c.done)}>
              <Txt style={{ flex: 1 }}>{SLOT_LABEL[c.slot]}</Txt>
            </CheckButton>
          ))
        }
      </YearGrid>
    </Card>
  );
}
