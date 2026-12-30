import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, HistoryButton, Icon, ProgressRing, Txt } from '@/core/ui/primitives';

import { commonFood, SUGGESTED_IDS } from './commonFoods';
import {
  calorieText,
  deleteEntry,
  entriesFor,
  favouriteFoods,
  logFood,
  MODULE_ID,
  targetFor,
  totalsFor,
  undoLast,
} from './data';
import { MAIN_MEALS, MEAL_LABEL, type FoodOption } from './logic';

export const MEALS_COLOR = '#E08A3C';

const open = (screen: 'add' | 'history') =>
  router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen } });

export function MealsCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const t = useTheme();
  const [added, setAdded] = useState<{ id: number; name: string }>();
  const data = useAsync(async () => {
    const target = targetFor(ctx, await ctx.schedule.getDayInfo(dateKey));
    const totals = await totalsFor(ctx, dateKey);
    const entries = await entriesFor(ctx, dateKey);
    const favourites = (await favouriteFoods(ctx)).slice(0, 4);
    return { target, totals, favourites, entries, logged: new Set(entries.map((e) => e.meal)) };
  }, [dateKey, refreshKey]);

  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;
  const { protein, calories } = data.totals;
  const chips: FoodOption[] = data.favourites.length ? data.favourites : SUGGESTED_IDS.map((id) => commonFood(id)!);
  // Gone once that entry has been removed, here or elsewhere.
  const undoable = added && data.entries.some((e) => e.id === added.id) ? added : undefined;

  const quickLog = async (f: FoodOption) => {
    const id = await logFood(ctx, f.ref);
    if (id === undefined) return;
    haptics.success();
    setAdded({ id, name: f.name });
  };
  const undo = () => {
    haptics.tap();
    if (undoable) void deleteEntry(ctx, undoable.id);
    else void undoLast(ctx, dateKey);
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name="fork.knife" size={20} color={MEALS_COLOR} />
        <Txt variant="headline" style={{ flex: 1 }}>Meals & Protein</Txt>
        <HistoryButton of="Meals" onPress={() => open('history')} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <ProgressRing progress={data.target ? protein / data.target : 0} size={92} stroke={9} color={MEALS_COLOR}>
          <Txt variant="title" maxScale={1.2} style={{ fontVariant: ['tabular-nums'] }}>{protein}</Txt>
          <Txt variant="caption" maxScale={1.2}>g protein</Txt>
        </ProgressRing>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Txt variant="secondary">{protein} / {data.target} g</Txt>
          <Txt variant="secondary">{calorieText(ctx, calories)}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {MAIN_MEALS.map((m) => {
              const done = data.logged.has(m);
              return (
                <View
                  key={m}
                  accessible
                  accessibilityLabel={`${MEAL_LABEL[m]} ${done ? 'logged' : 'not logged'}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Icon name={done ? 'checkmark.circle.fill' : 'circle'} size={14} color={done ? MEALS_COLOR : t.textTertiary} />
                  <Txt variant="caption">{MEAL_LABEL[m]}</Txt>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {chips.map((f) => (
          <Button key={f.key} title={`+ ${f.name}`} kind="soft" color={MEALS_COLOR} onPress={() => void quickLog(f)} />
        ))}
      </View>

      {data.entries.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Txt variant="secondary" numberOfLines={1} style={{ flex: 1 }}>
            {undoable ? `Added ${undoable.name}` : `Last: ${data.entries[0].name}`}
          </Txt>
          <Button
            title="Undo"
            icon="arrow.uturn.backward"
            kind="plain"
            color={MEALS_COLOR}
            accessibilityLabel={undoable ? `Undo adding ${undoable.name}` : 'Undo last food entry'}
            onPress={undo}
          />
        </View>
      ) : null}

      <Button title="Add food" icon="plus" color={MEALS_COLOR} onPress={() => open('add')} />
    </Card>
  );
}
