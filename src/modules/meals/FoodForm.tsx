import { useState } from 'react';
import { Switch, View } from 'react-native';

import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { Button, Card, Txt } from '@/core/ui/primitives';

import { MEALS_COLOR } from './colors';
import { archiveFood, createFood, updateFood, type FoodInput } from './data';
import { Field, FormScreen } from './forms';
import { formatAmount, perServing, LIMITS, parseAmount, type FoodOption } from './logic';

export interface Editing {
  /** Set when changing a saved food; unset for a new one or a copy. */
  id?: number;
  initial?: Partial<FoodInput>;
}

/** A food of the user's own: typed once, then either kept in My foods or used just this time. */
export function FoodForm({
  ctx,
  id,
  initial,
  onSaved,
  onCancel,
  onRemoved,
}: Editing & {
  ctx: ModuleContext;
  onSaved: (food: Omit<FoodOption, 'key' | 'ref'>, id: number | null) => void;
  onCancel: () => void;
  onRemoved: () => void;
}) {
  const t = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [protein, setProtein] = useState(initial?.protein === undefined ? '' : formatAmount(initial.protein));
  const [calories, setCalories] = useState(initial?.calories === undefined ? '' : formatAmount(initial.calories));
  const [grams, setGrams] = useState(initial?.grams ? formatAmount(initial.grams) : '');
  const [per100, setPer100] = useState(false);
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    const number = (text: string, max: number) => (text.trim() ? parseAmount(text, max) : 0);
    const p = number(protein, LIMITS.protein);
    const c = number(calories, LIMITS.calories);
    const g = number(grams, 2000);
    if (!name.trim()) return setError('Give the food a name.');
    if (p === null || c === null || g === null) {
      return setError(`Enter numbers only: protein up to ${LIMITS.protein} g, calories up to ${LIMITS.calories}.`);
    }
    if (!p && !c) return setError('Enter protein or calories.');
    const values = perServing({ protein: p, calories: c, grams: g || null, per100 });
    const input: FoodInput = { name: name.trim(), favourite: !!initial?.favourite, ...values };
    setBusy(true);
    let savedId: number | null = null;
    if (id !== undefined) {
      await updateFood(ctx, id, input);
      savedId = id;
    } else if (keep) {
      savedId = await createFood(ctx, input);
    }
    onSaved(
      {
        name: input.name,
        keywords: '',
        step: 0.5,
        protein: input.protein,
        calories: input.calories,
        favourite: input.favourite,
        grams: input.grams ?? undefined,
        serving: input.grams ? `1 serving (${formatAmount(input.grams)} g)` : '1 serving',
      },
      savedId,
    );
  };

  return (
    <FormScreen>
      <Card>
        <Txt variant="headline">{id !== undefined ? 'Edit food' : 'Your own food'}</Txt>
        <View style={{ flexDirection: 'row' }}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Protein bar, mum’s stew…" />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Chip label="Per serving" fill color={MEALS_COLOR} selected={!per100} onPress={() => setPer100(false)} />
          <Chip label="Per 100 g" fill color={MEALS_COLOR} selected={per100} onPress={() => setPer100(true)} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Field label="Protein (g)" numeric value={protein} onChangeText={setProtein} />
          <Field label="Calories (kcal)" numeric value={calories} onChangeText={setCalories} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Field
            label="One serving weighs (g), optional"
            numeric
            value={grams}
            onChangeText={setGrams}
            placeholder={per100 ? '100' : 'Lets you log it by weight'}
          />
        </View>
        {id === undefined ? (
          <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt>Keep in My foods</Txt>
            <Switch accessibilityLabel="Keep in My foods" value={keep} onValueChange={setKeep} trackColor={{ true: MEALS_COLOR }} />
          </View>
        ) : null}
        {error ? <Txt variant="caption" color={t.danger}>{error}</Txt> : null}
        <Button title={id !== undefined ? 'Save' : 'Pick this food'} color={MEALS_COLOR} disabled={busy} onPress={() => void save()} />
        <Button title="Cancel" kind="plain" color={t.textSecondary} onPress={onCancel} />
      </Card>
      {id !== undefined ? (
        <Button title="Remove from My foods" kind="danger" onPress={() => void archiveFood(ctx, id).then(onRemoved)} />
      ) : null}
    </FormScreen>
  );
}
