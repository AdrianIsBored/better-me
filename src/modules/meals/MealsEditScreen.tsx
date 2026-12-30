import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { Button, Card, Txt } from '@/core/ui/primitives';
import { RulerWheel } from '@/core/ui/wheels';

import { MEALS_COLOR } from './colors';
import { deleteEntry, getEntry, updateEntry, type Entry } from './data';
import { Field, FormScreen, MealChips } from './forms';
import { formatAmount, formatServings, LIMITS, parseAmount, type MealSlot } from './logic';

/** Empty counts as 0; returns null if either value is invalid. */
function amounts(protein: string, calories: string) {
  const p = protein.trim() ? parseAmount(protein, LIMITS.protein) : 0;
  const c = calories.trim() ? parseAmount(calories, LIMITS.calories) : 0;
  return p === null || c === null ? null : { protein: p, calories: c };
}

const BAD_NUMBERS = `Enter numbers only: protein up to ${LIMITS.protein} g, calories up to ${LIMITS.calories}.`;

/** Change or delete something already logged. */
export function MealsEditScreen({ ctx }: { ctx: ModuleContext }) {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  const id = Number(entry);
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
  const [servings, setServings] = useState(formatServings(entry.servings));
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
    // The fields show rounded numbers, so anything left alone keeps its stored value.
    const kept = servings === formatServings(entry.servings) ? entry.servings : n;
    const grams = entry.grams ? Math.round((entry.grams / entry.servings) * kept * 100) / 100 : null;
    await updateEntry(ctx, entry.id, {
      name,
      meal,
      grams,
      servings: kept,
      protein: protein === formatAmount(entry.protein) ? entry.protein : a.protein,
      calories: calories === formatAmount(entry.calories) ? entry.calories : a.calories,
    });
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
        <RulerWheel
          label="Servings"
          accessibilityLabel="Servings"
          value={parseAmount(servings, LIMITS.servings) ?? entry.servings}
          onChange={(v) => changeServings(formatServings(v))}
          min={0.25}
          max={LIMITS.servings}
          step={0.25}
          color={MEALS_COLOR}
          formatValue={(v) => `${formatServings(v)} ×`}
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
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
