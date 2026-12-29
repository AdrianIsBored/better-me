import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { Button, Card, Icon, ProgressRing, Txt } from '@/core/ui/primitives';

import { calorieText, entriesFor, logFood, MODULE_ID, searchFoods, targetFor, totalsFor, undoLast } from './data';
import { MAIN_MEALS, MEAL_LABEL } from './logic';

export const MEALS_COLOR = '#E08A3C';

const open = (screen: 'add' | 'history') =>
  router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen } });

export function MealsCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const t = useTheme();
  const data = useAsync(async () => {
    const target = targetFor(ctx, await ctx.schedule.getDayInfo(dateKey));
    const totals = await totalsFor(ctx, dateKey);
    const entries = await entriesFor(ctx, dateKey);
    const favourites = (await searchFoods(ctx)).filter((f) => f.favourite).slice(0, 4);
    return { target, totals, favourites, count: entries.length, logged: new Set(entries.map((e) => e.meal)) };
  }, [dateKey, refreshKey]);

  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;
  const { protein, calories } = data.totals;

  return (
    <Card onPress={() => open('history')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <ProgressRing progress={data.target ? protein / data.target : 0} size={72} color={MEALS_COLOR}>
          <Icon name="fork.knife" size={24} color={MEALS_COLOR} />
        </ProgressRing>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="headline">Meals & Protein</Txt>
          <Txt variant="title" style={{ fontVariant: ['tabular-nums'] }}>
            {protein} g<Txt variant="secondary"> / {data.target} g protein</Txt>
          </Txt>
          <Txt variant="caption">{calorieText(ctx, calories)}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {MAIN_MEALS.map((m) => {
          const done = data.logged.has(m);
          return (
            <View
              key={m}
              accessible
              accessibilityLabel={`${MEAL_LABEL[m]} ${done ? 'logged' : 'not logged'}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Icon name={done ? 'checkmark.circle.fill' : 'circle'} size={15} color={done ? MEALS_COLOR : t.textTertiary} />
              <Txt variant="caption">{MEAL_LABEL[m]}</Txt>
            </View>
          );
        })}
      </View>
      {data.favourites.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {data.favourites.map((f) => (
            <Button key={f.id} title={`+ ${f.name}`} kind="soft" color={MEALS_COLOR} onPress={() => void logFood(ctx, f.id)} />
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Button title="Add food" icon="plus" color={MEALS_COLOR} style={{ flex: 1 }} onPress={() => open('add')} />
        {data.count > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo last food entry"
            hitSlop={8}
            style={{ padding: spacing.md }}
            onPress={() => void undoLast(ctx, dateKey)}>
            <Icon name="arrow.uturn.backward" size={18} color={t.textSecondary} />
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}
