import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { toDateKey } from '@/core/time';
import { Button, Card, Group, Icon, Row, SectionTitle, Txt } from '@/core/ui/primitives';

import {
  addEntry,
  archiveFood,
  createFood,
  deleteEntry,
  getEntry,
  logFood,
  searchFoods,
  suggestedSlot,
  undoLast,
  updateEntry,
  updateFood,
  type Entry,
  type Food,
} from './data';
import { Field, FormScreen, MealChips } from './forms';
import { formatAmount, LIMITS, parseAmount, type MealSlot } from './logic';
import { MEALS_COLOR } from './MealsCard';

/** Log saved foods or a quick add; with ?entry=<id> it edits that entry instead. */
export function MealsAddScreen({ ctx }: { ctx: ModuleContext }) {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  return entry ? <EditEntry ctx={ctx} id={Number(entry)} /> : <LogFood ctx={ctx} />;
}

/** Empty counts as 0; returns null if either value is invalid. */
function amounts(protein: string, calories: string) {
  const p = protein.trim() ? parseAmount(protein, LIMITS.protein) : 0;
  const c = calories.trim() ? parseAmount(calories, LIMITS.calories) : 0;
  return p === null || c === null ? null : { protein: p, calories: c };
}

const BAD_NUMBERS = `Enter numbers only: protein up to ${LIMITS.protein} g, calories up to ${LIMITS.calories}.`;

function LogFood({ ctx }: { ctx: ModuleContext }) {
  const t = useTheme();
  const refresh = useRefreshKey();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<MealSlot>();
  const [servings, setServings] = useState(1);
  const [editing, setEditing] = useState<Food | 'new'>();
  const [message, setMessage] = useState('');

  const foods = useAsync(() => searchFoods(ctx, query), [query, refresh]);
  const suggested = useAsync(() => suggestedSlot(ctx), [refresh]);

  if (editing) {
    return <FoodForm ctx={ctx} food={editing === 'new' ? undefined : editing} onDone={() => setEditing(undefined)} />;
  }

  const added = (what: string) => {
    setMessage(`Added ${what}`);
    setServings(1);
  };

  return (
    <FormScreen>
      <SectionTitle>Meal</SectionTitle>
      <MealChips value={chosen ?? suggested} onChange={setChosen} />

      {message ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="secondary" style={{ flex: 1 }}>{message}</Txt>
          <Button
            title="Undo"
            kind="plain"
            color={MEALS_COLOR}
            onPress={() => {
              setMessage('');
              void undoLast(ctx, toDateKey(new Date()));
            }}
          />
        </View>
      ) : null}

      <SectionTitle>Saved foods</SectionTitle>
      <View style={{ flexDirection: 'row' }}>
        <Field label="Search" value={query} onChangeText={setQuery} placeholder="Food name" />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Txt style={{ flex: 1 }}>Servings: {formatAmount(servings)}</Txt>
        <Stepper icon="minus" label="Fewer servings" onPress={() => setServings((s) => Math.max(0.5, s - 0.5))} />
        <Stepper icon="plus" label="More servings" onPress={() => setServings((s) => Math.min(LIMITS.servings, s + 0.5))} />
      </View>
      {foods && foods.length > 0 ? (
        <Group>
          {foods.map((f, i) => (
            <Row
              key={f.id}
              title={`${f.favourite ? '★ ' : ''}${f.name}`}
              subtitle={`${formatAmount(f.protein)} g protein · ${formatAmount(f.calories)} kcal per serving`}
              last={i === foods.length - 1}
              onPress={() => {
                void logFood(ctx, f.id, { servings, meal: chosen });
                added(f.name);
              }}
              right={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${f.name}`}
                  hitSlop={10}
                  onPress={() => setEditing(f)}>
                  <Icon name="pencil" size={17} color={t.textSecondary} />
                </Pressable>
              }
            />
          ))}
        </Group>
      ) : (
        <Txt variant="secondary">{query ? 'No matching foods.' : 'No saved foods yet.'}</Txt>
      )}
      <Button title="New food" kind="soft" color={MEALS_COLOR} onPress={() => setEditing('new')} />

      <SectionTitle>Quick add</SectionTitle>
      <QuickAdd ctx={ctx} meal={chosen} onAdded={added} />
    </FormScreen>
  );
}

function Stepper({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ backgroundColor: t.track, borderRadius: 999, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={16} />
    </Pressable>
  );
}

function QuickAdd({ ctx, meal, onAdded }: { ctx: ModuleContext; meal?: MealSlot; onAdded: (what: string) => void }) {
  const t = useTheme();
  const [name, setName] = useState('');
  const [protein, setProtein] = useState('');
  const [calories, setCalories] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    const a = amounts(protein, calories);
    if (!a) return setError(BAD_NUMBERS);
    if (!a.protein && !a.calories) return setError('Enter protein or calories.');
    setError('');
    setName('');
    setProtein('');
    setCalories('');
    await addEntry(ctx, { name, ...a, meal });
    onAdded(name.trim() || 'quick add');
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row' }}>
        <Field label="Name (optional)" value={name} onChangeText={setName} />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Field label="Protein (g)" numeric value={protein} onChangeText={setProtein} />
        <Field label="Calories (kcal)" numeric value={calories} onChangeText={setCalories} />
      </View>
      {error ? <Txt variant="caption" color={t.danger}>{error}</Txt> : null}
      <Button title="Add" color={MEALS_COLOR} onPress={() => void submit()} />
    </Card>
  );
}

function FoodForm({ ctx, food, onDone }: { ctx: ModuleContext; food?: Food; onDone: () => void }) {
  const t = useTheme();
  const [name, setName] = useState(food?.name ?? '');
  const [protein, setProtein] = useState(food ? formatAmount(food.protein) : '');
  const [calories, setCalories] = useState(food ? formatAmount(food.calories) : '');
  const [favourite, setFavourite] = useState(!!food?.favourite);
  const [error, setError] = useState('');

  const save = async () => {
    const a = amounts(protein, calories);
    if (!name.trim()) return setError('Give the food a name.');
    if (!a) return setError(BAD_NUMBERS);
    const input = { name, ...a, favourite };
    if (food) await updateFood(ctx, food.id, input);
    else await createFood(ctx, input);
    onDone();
  };

  return (
    <FormScreen>
      <Card>
        <Txt variant="headline">{food ? 'Edit food' : 'New food'}</Txt>
        <View style={{ flexDirection: 'row' }}>
          <Field label="Name" value={name} onChangeText={setName} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Field label="Protein per serving (g)" numeric value={protein} onChangeText={setProtein} />
          <Field label="Calories per serving" numeric value={calories} onChangeText={setCalories} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt>Favourite</Txt>
          <Switch accessibilityLabel="Favourite" value={favourite} onValueChange={setFavourite} trackColor={{ true: MEALS_COLOR }} />
        </View>
        {error ? <Txt variant="caption" color={t.danger}>{error}</Txt> : null}
        <Button title="Save" color={MEALS_COLOR} onPress={() => void save()} />
        <Button title="Cancel" kind="plain" color={t.textSecondary} onPress={onDone} />
      </Card>
      {food ? (
        <Button title="Remove from saved foods" kind="danger" onPress={() => void archiveFood(ctx, food.id).then(onDone)} />
      ) : null}
    </FormScreen>
  );
}

function EditEntry({ ctx, id }: { ctx: ModuleContext; id: number }) {
  const data = useAsync(async () => ({ entry: await getEntry(ctx, id) }), [id]);
  if (!data?.entry) {
    return <FormScreen><Txt variant="secondary">{data ? 'Entry not found.' : 'Loading…'}</Txt></FormScreen>;
  }
  return <EntryForm key={id} ctx={ctx} entry={data.entry} />;
}

function EntryForm({ ctx, entry }: { ctx: ModuleContext; entry: Entry }) {
  const t = useTheme();
  const [name, setName] = useState(entry.name);
  const [meal, setMeal] = useState<MealSlot>(entry.meal);
  const [servings, setServings] = useState(formatAmount(entry.servings));
  const [protein, setProtein] = useState(formatAmount(entry.protein));
  const [calories, setCalories] = useState(formatAmount(entry.calories));
  const [error, setError] = useState('');

  // Changing servings rescales the totals from the stored snapshot.
  const changeServings = (text: string) => {
    setServings(text);
    const n = parseAmount(text, LIMITS.servings);
    if (!n) return;
    setProtein(formatAmount((entry.protein / entry.servings) * n));
    setCalories(formatAmount((entry.calories / entry.servings) * n));
  };

  const save = async () => {
    const n = parseAmount(servings, LIMITS.servings);
    const a = amounts(protein, calories);
    if (!n) return setError(`Servings must be above 0, up to ${LIMITS.servings}.`);
    if (!a) return setError(BAD_NUMBERS);
    await updateEntry(ctx, entry.id, { name, meal, servings: n, ...a });
    router.back();
  };

  return (
    <FormScreen>
      <Card>
        <Txt variant="headline">Edit entry</Txt>
        <MealChips value={meal} onChange={setMeal} />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Field label="Name" value={name} onChangeText={setName} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Field label="Servings" numeric value={servings} onChangeText={changeServings} />
          <Field label="Protein (g)" numeric value={protein} onChangeText={setProtein} />
          <Field label="Calories" numeric value={calories} onChangeText={setCalories} />
        </View>
        {error ? <Txt variant="caption" color={t.danger}>{error}</Txt> : null}
        <Button title="Save" color={MEALS_COLOR} onPress={() => void save()} />
      </Card>
      <Button
        title="Delete entry"
        kind="danger"
        onPress={() => void deleteEntry(ctx, entry.id).then(() => router.back())}
      />
    </FormScreen>
  );
}
