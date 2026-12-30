import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { addDays, formatClock, fromDateKey } from '@/core/time';
import { Button, Card, Group, IconButton, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import { MEALS_COLOR } from './colors';
import { calorieText, deleteEntry, entriesFor, MODULE_ID, targetFor, totalsFor } from './data';
import { foodIcon } from './foodIcons';
import { formatAmount, formatServings, MEAL_LABEL } from './logic';

const addParams = { module: MODULE_ID, screen: 'add' };

export function MealsHistoryScreen({ ctx }: { ctx: ModuleContext }) {
  const t = useTheme();
  const refresh = useRefreshKey();
  const today = useToday();
  const [picked, setPicked] = useState<string>();
  const selected = picked ?? today;

  const data = useAsync(async () => {
    const week = await Promise.all(
      Array.from({ length: 7 }, async (_, i) => {
        const date = addDays(today, i - 6);
        const target = targetFor(ctx, await ctx.schedule.getDayInfo(date));
        return { date, target, ...(await totalsFor(ctx, date)) };
      }),
    );
    const entries = await entriesFor(ctx, selected);
    const streak = await ctx.progress.streak(MODULE_ID, today);
    return { week, entries, streak };
  }, [refresh, selected, today]);

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  const max = Math.max(...data.week.map((w) => Math.max(w.target, w.protein)), 1);
  const day = data.week.find((w) => w.date === selected) ?? data.week[6];
  const dayName = (key: string) =>
    key === today ? 'Today' : fromDateKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="headline">Protein, last 7 days</Txt>
          <Txt variant="caption">🔥 {data.streak.current}-day streak</Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: spacing.sm }}>
          {data.week.map((w) => (
            <Pressable
              key={w.date}
              accessibilityRole="button"
              accessibilityLabel={`${dayName(w.date)}: ${w.protein} of ${w.target} grams of protein`}
              accessibilityState={{ selected: w.date === selected }}
              onPress={() => setPicked(w.date)}
              style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: '70%',
                  height: Math.max(4, (w.protein / max) * 96),
                  borderRadius: 6,
                  backgroundColor: w.protein >= w.target ? MEALS_COLOR : `${MEALS_COLOR}66`,
                }}
              />
              <Txt variant="caption" color={w.date === selected ? t.text : undefined}>
                {fromDateKey(w.date).toLocaleDateString(undefined, { weekday: 'narrow' })}
              </Txt>
            </Pressable>
          ))}
        </View>
      </Card>

      <SectionTitle>{dayName(selected)}</SectionTitle>
      <Txt variant="secondary" style={{ marginLeft: spacing.xs }}>
        {day.protein} / {day.target} g protein · {calorieText(ctx, day.calories)}
      </Txt>
      {data.entries.length === 0 ? (
        <Txt variant="secondary" style={{ marginLeft: spacing.xs }}>Nothing logged.</Txt>
      ) : (
        <Group>
          {data.entries.map((e, i) => (
            <Row
              key={e.id}
              title={`${foodIcon(e.name)} ${e.name}${e.grams ? `, ${formatServings(e.grams)} g` : e.servings === 1 ? '' : ` × ${formatServings(e.servings)}`}`}
              subtitle={`${MEAL_LABEL[e.meal]} · ${formatClock(new Date(e.ts))} · ${formatAmount(e.protein)} g · ${formatAmount(e.calories)} kcal`}
              last={i === data.entries.length - 1}
              onPress={() =>
                router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'edit', entry: String(e.id) } })
              }
              right={
                <IconButton
                  icon="trash"
                  size={17}
                  color={t.danger}
                  accessibilityLabel={`Delete ${e.name}`}
                  onPress={() => void deleteEntry(ctx, e.id)}
                />
              }
            />
          ))}
        </Group>
      )}
      <Button
        title="Add food"
        icon="plus"
        color={MEALS_COLOR}
        onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: addParams })}
      />
    </Screen>
  );
}
