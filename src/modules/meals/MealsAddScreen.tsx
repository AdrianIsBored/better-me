import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Keyboard, ScrollView, useWindowDimensions, View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { addDays, fromDateKey } from '@/core/time';
import { Chip } from '@/core/ui/Chip';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, IconButton, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import {
  addFood,
  addMissing,
  amountText,
  basketTotals,
  removeFood,
  replaceFood,
  setAmount,
  setUnit,
  type BasketItem,
} from './basket';
import { BasketTray } from './BasketTray';
import { MEALS_COLOR } from './colors';
import { commonFood, FOOD_CATEGORIES, STARTER_IDS, type FoodCategory } from './commonFoods';
import { allFoods, foodHistory, lastMeal, logBasket, setFavourite, suggestedSlot } from './data';
import { FoodForm, type Editing } from './FoodForm';
import { foodIcon } from './foodIcons';
import { FoodTile } from './FoodTile';
import { Field, MealChips } from './forms';
import { formatAmount, MEAL_LABEL, MEAL_SLOTS, recentAndFrequent, searchOptions, type FoodOption, type MealSlot } from './logic';

type Page = 'usual' | 'mine' | FoodCategory;
const PAGES: { key: Page; label: string }[] = [
  { key: 'usual', label: 'Usual' },
  { key: 'mine', label: 'My foods' },
  ...FOOD_CATEGORIES.map((c) => ({ key: c, label: c })),
];
const USUAL_COUNT = 12;

/** The food menu: tap foods, set how much of each, then log them together. Nothing is logged before that. */
export function MealsAddScreen({ ctx }: { ctx: ModuleContext }) {
  const params = useLocalSearchParams<{ meal?: string }>();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const refresh = useRefreshKey();
  const today = useToday();
  /** Remembers which link it was chosen under: a reminder tapped while the menu is open brings its own meal. */
  const [choice, setChoice] = useState<{ meal: MealSlot; link?: string }>();
  const setChosen = (m: MealSlot) => setChoice({ meal: m, link: params.meal });
  const chosen = choice && choice.link === params.meal ? choice.meal : MEAL_SLOTS.find((m) => m === params.meal);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState<Page>('usual');
  const [items, setItems] = useState<BasketItem[]>([]);
  const [activeKey, setActiveKey] = useState<string>();
  const [editing, setEditing] = useState<Editing>();
  const submitted = useRef(false);
  const customs = useRef(0);

  const suggested = useAsync(() => suggestedSlot(ctx), [refresh]);
  const meal = chosen ?? suggested;
  const data = useAsync(async () => {
    const foods = await allFoods(ctx);
    const starters = STARTER_IDS.map((id) => foods.find((f) => f.ref === id) ?? commonFood(id)!);
    const usual = [...foods.filter((f) => f.favourite), ...recentAndFrequent(await foodHistory(ctx), foods, 6, USUAL_COUNT)];
    const unique = [...new Map([...usual, ...starters].map((f) => [f.key, f])).values()];
    return { foods, usual: unique.slice(0, Math.max(USUAL_COUNT, foods.filter((f) => f.favourite).length)) };
  }, [refresh]);
  const last = useAsync(async () => (meal ? await lastMeal(ctx, meal, today) : null), [meal, today, refresh]);

  const active = items.find((i) => i.food.key === activeKey) ?? items.at(-1);

  const pick = (food: FoodOption) => {
    Keyboard.dismiss();
    setItems((now) => addFood(now, food));
    setActiveKey(food.key);
  };
  const close = () => {
    if (!items.length) return router.back();
    Alert.alert('Leave without adding?', 'The foods you picked won’t be logged.', [
      { text: 'Keep picking', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => router.back() },
    ]);
  };
  const submit = async () => {
    if (submitted.current || !meal) return;
    submitted.current = true;
    try {
      await logBasket(ctx, items, meal);
      haptics.success();
      router.back();
    } catch {
      submitted.current = false;
      Alert.alert('Couldn’t save', 'Nothing was logged. Please try again.');
    }
  };

  const header = (
    <Stack.Screen
      options={{
        // Swiping the sheet away would lose what was picked.
        gestureEnabled: !items.length && !editing,
        headerLeft: () => <IconButton icon="xmark" accessibilityLabel="Close" onPress={editing ? () => setEditing(undefined) : close} />,
      }}
    />
  );

  if (editing) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <FoodForm
          ctx={ctx}
          {...editing}
          onCancel={() => setEditing(undefined)}
          onRemoved={() => {
            setItems((now) => removeFood(now, `saved:${editing.id}`));
            setEditing(undefined);
          }}
          onSaved={(values, id) => {
            const key = id === null ? `custom:${++customs.current}` : `saved:${id}`;
            const food: FoodOption = { ...values, key, ref: id ?? '' };
            setItems((now) =>
              now.some((i) => i.food.key === key)
                ? replaceFood(now, food)
                : addFood(now, food),
            );
            setActiveKey(key);
            setEditing(undefined);
          }}
        />
      </View>
    );
  }

  const foods = data?.foods ?? [];
  const searching = query.trim().length > 0;
  const shown = searching
    ? searchOptions(foods, query).slice(0, 30)
    : page === 'usual'
      ? (data?.usual ?? [])
      : page === 'mine'
        ? foods.filter((f) => typeof f.ref === 'number' || f.favourite)
        : foods.filter((f) => f.category === page);

  const columns = Math.max(3, Math.floor((width - spacing.lg * 2 + spacing.sm) / (112 + spacing.sm)));
  const tile = Math.floor((width - spacing.lg * 2 - spacing.sm * (columns - 1)) / columns);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {header}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingVertical: spacing.md, gap: spacing.md }}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          <MealChips value={meal} onChange={setChosen} />
          <View style={{ flexDirection: 'row' }}>
            <Field label="Search" hideLabel value={query} onChangeText={setQuery} placeholder="Search eggs, rice, chicken…" clearButtonMode="while-editing" />
          </View>
        </View>

        {searching ? null : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
            {PAGES.map((p) => (
              <Chip key={p.key} label={p.label} color={MEALS_COLOR} selected={p.key === page} onPress={() => setPage(p.key)} />
            ))}
          </ScrollView>
        )}

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          {!searching && page === 'usual' && meal && last ? (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="headline">
                    {last.date === addDays(today, -1)
                      ? `Yesterday’s ${MEAL_LABEL[meal].toLowerCase()}`
                      : `${MEAL_LABEL[meal]}, ${fromDateKey(last.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`}
                  </Txt>
                  <Txt variant="secondary" numberOfLines={2}>
                    {last.items.map((i) => `${foodIcon(i.food.name)} ${i.food.name}`).join(', ')} · {basketTotals(last.items).protein} g
                  </Txt>
                </View>
                <Button
                  title="Repeat"
                  kind="soft"
                  color={MEALS_COLOR}
                  accessibilityLabel={`Pick the same ${MEAL_LABEL[meal].toLowerCase()} again`}
                  onPress={() => {
                    setItems((now) => addMissing(now, last.items));
                    setActiveKey(last.items[0].food.key);
                  }}
                />
              </View>
            </Card>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {shown.map((f) => {
              const picked = items.find((i) => i.food.key === f.key);
              return (
                <FoodTile
                  key={f.key}
                  width={tile}
                  icon={foodIcon(f.name)}
                  name={f.name}
                  note={`${Math.round(f.protein)} g protein`}
                  spoken={`${f.name}, ${f.serving ?? '1 serving'}, ${formatAmount(f.protein)} grams of protein, ${f.calories} calories`}
                  amount={picked ? amountText(picked) : undefined}
                  onPress={() => pick(f)}
                />
              );
            })}
            {data ? (
              <FoodTile
                width={tile}
                icon="✏️"
                name={searching ? `Add “${query.trim()}”` : 'Your own'}
                spoken="Add a food of your own"
                onPress={() => setEditing({ initial: searching ? { name: query.trim() } : undefined })}
              />
            ) : null}
          </View>
          {searching && !shown.length ? <Txt variant="secondary">No matching foods. You can add it yourself.</Txt> : null}
          <Txt variant="caption">Protein is per serving; pick a food to see how much that is. Values are approximate (USDA FoodData Central, typical portions).</Txt>
        </View>
      </ScrollView>

      {active && meal ? (
        <BasketTray
          items={items}
          active={active}
          mealName={MEAL_LABEL[meal].toLowerCase()}
          onSelect={setActiveKey}
          onAmount={(amount, unit) => setItems((now) => setAmount(now, active.food.key, amount, unit))}
          onUnit={(unit) => setItems((now) => setUnit(now, active.food.key, unit))}
          onRemove={() => setItems((now) => removeFood(now, active.food.key))}
          onFavourite={
            active.food.ref === ''
              ? undefined
              : () => {
                  const favourite = !active.food.favourite;
                  setItems((now) => now.map((i) => (i.food.key === active.food.key ? { ...i, food: { ...i.food, favourite } } : i)));
                  void setFavourite(ctx, active.food, favourite);
                }
          }
          onEdit={
            typeof active.food.ref === 'number'
              ? () => {
                  // From the list, not the basket: a repeated meal keeps the values it was eaten with.
                  const f = foods.find((x) => x.key === active.food.key) ?? active.food;
                  setEditing({ id: f.ref as number, initial: f });
                }
              : undefined
          }
          onSubmit={() => void submit()}
        />
      ) : null}
    </View>
  );
}
