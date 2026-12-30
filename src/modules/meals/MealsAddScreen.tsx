import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Switch, View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { FloatingBar } from '@/core/ui/FloatingBar';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Group, Icon, Row, SectionTitle, Txt } from '@/core/ui/primitives';
import { RulerWheel } from '@/core/ui/wheels';

import { FOOD_CATEGORIES, type FoodCategory } from './commonFoods';
import {
  addEntry,
  allFoods,
  archiveFood,
  createFood,
  deleteEntry,
  foodHistory,
  getEntry,
  logFood,
  setFavourite,
  suggestedSlot,
  updateEntry,
  updateFood,
  type Entry,
  type FoodInput,
} from './data';
import { Field, FormScreen, MealChips } from './forms';
import {
  formatAmount,
  formatServings,
  LIMITS,
  parseAmount,
  recentAndFrequent,
  searchOptions,
  type FoodOption,
  type MealSlot,
} from './logic';
import { MEALS_COLOR } from './MealsCard';

/** Log a food or a quick add; with ?entry=<id> it edits that entry instead. */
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

const nutrition = (protein: number, calories: number) =>
  `${formatAmount(protein)} g protein · ${Math.round(calories)} kcal`;

/** How long the Undo bar stays. Entries can always be removed from History. */
const ADDED_MS = 8000;

interface Editing {
  /** Set when changing a saved food; unset for a new one or a copy. */
  id?: number;
  initial?: FoodInput;
}

function LogFood({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<MealSlot>();
  /** Which list row has its servings wheel showing. */
  const [openRow, setOpenRow] = useState<string>();
  const [category, setCategory] = useState<FoodCategory | null>();
  const [editing, setEditing] = useState<Editing>();
  const [added, setAdded] = useState<{ id: number; name: string }>();
  const [quickAdd, setQuickAdd] = useState(false);

  useEffect(() => {
    if (!added) return;
    AccessibilityInfo.announceForAccessibility(`Added ${added.name}`);
    const timer = setTimeout(() => setAdded(undefined), ADDED_MS);
    return () => clearTimeout(timer);
  }, [added]);

  const data = useAsync(async () => {
    const foods = await allFoods(ctx);
    return { foods, recent: recentAndFrequent(await foodHistory(ctx), foods) };
  }, [refresh]);
  const suggested = useAsync(() => suggestedSlot(ctx), [refresh]);

  if (editing) {
    return <FoodForm ctx={ctx} {...editing} onDone={() => setEditing(undefined)} />;
  }

  const onAdded = (id: number, name: string) => {
    haptics.success();
    setAdded({ id, name });
    setOpenRow(undefined);
  };

  const foods = data?.foods ?? [];
  const mine = foods.filter((f) => typeof f.ref === 'number' || f.favourite);
  // With nothing of their own yet, start on eggs & dairy so there is something to tap.
  const shown = category === undefined && data && !data.recent.length && !mine.length ? FOOD_CATEGORIES[0] : category;
  const results = searchOptions(foods, query);

  const list = (section: string, items: FoodOption[]) => (
    <Group>
      {items.map((f, i) => {
        const row = `${section}:${f.key}`;
        const last = i === items.length - 1;
        return (
          <View key={f.key}>
            <Row
              title={`${f.favourite ? '★ ' : ''}${f.name}`}
              subtitle={`${f.serving ?? '1 serving'} · ${nutrition(f.protein, f.calories)}`}
              last={last && openRow !== row}
              onPress={() => {
                haptics.tap();
                setOpenRow(openRow === row ? undefined : row);
              }}
              badge={<Icon name={openRow === row ? 'chevron.up' : 'plus.circle.fill'} size={22} color={MEALS_COLOR} />}
            />
            {openRow === row ? (
              <LogPanel
                ctx={ctx}
                food={f}
                meal={chosen}
                onAdded={onAdded}
                onEdit={() =>
                  setEditing({
                    id: typeof f.ref === 'number' ? f.ref : undefined,
                    initial: {
                      name: typeof f.ref === 'number' ? f.name : `${f.name} (${f.serving})`,
                      protein: f.protein,
                      calories: f.calories,
                      favourite: f.favourite,
                    },
                  })
                }
              />
            ) : null}
          </View>
        );
      })}
    </Group>
  );

  return (
    <View style={{ flex: 1 }}>
      <FormScreen>
        <MealChips value={chosen ?? suggested} onChange={setChosen} />

        <View style={{ flexDirection: 'row' }}>
          <Field label="Search" value={query} onChangeText={setQuery} placeholder="Eggs, rice, my foods…" />
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            title={quickAdd ? 'Close quick add' : 'Quick add'}
            kind="soft"
            color={MEALS_COLOR}
            style={{ flex: 1 }}
            onPress={() => setQuickAdd(!quickAdd)}
          />
          <Button title="New food" kind="soft" color={MEALS_COLOR} style={{ flex: 1 }} onPress={() => setEditing({})} />
        </View>
        {quickAdd ? <QuickAdd ctx={ctx} meal={chosen} onAdded={onAdded} /> : null}

        {query.trim() ? (
          results.length ? (
            list('search', results.slice(0, 30))
          ) : (
            <Txt variant="secondary">No matching foods.</Txt>
          )
        ) : (
          <>
            {data?.recent.length ? (
              <>
                <SectionTitle>Recent & frequent</SectionTitle>
                {list('recent', data.recent)}
              </>
            ) : null}
            {mine.length ? (
              <>
                <SectionTitle>My foods</SectionTitle>
                {list('mine', mine)}
              </>
            ) : null}
            <SectionTitle>Common foods</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {FOOD_CATEGORIES.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  color={MEALS_COLOR}
                  selected={c === shown}
                  onPress={() => setCategory(c === shown ? null : c)}
                />
              ))}
            </View>
            {shown ? list('category', foods.filter((f) => f.category === shown)) : null}
          </>
        )}
        <Txt variant="caption">Common food values are approximate (USDA FoodData Central, typical portions).</Txt>
      </FormScreen>
      {added ? (
        <FloatingBar key={added.id}>
          <Txt variant="secondary" numberOfLines={1} style={{ flex: 1 }}>Added {added.name}</Txt>
          <Button
            title="Undo"
            kind="plain"
            color={MEALS_COLOR}
            accessibilityLabel={`Undo adding ${added.name}`}
            onPress={() => {
              setAdded(undefined);
              void deleteEntry(ctx, added.id);
            }}
          />
        </FloatingBar>
      ) : null}
    </View>
  );
}

/** The servings wheel with a live preview, shown under the tapped food. */
function LogPanel({
  ctx,
  food,
  meal,
  onAdded,
  onEdit,
}: {
  ctx: ModuleContext;
  food: FoodOption;
  meal?: MealSlot;
  onAdded: (id: number, name: string) => void;
  onEdit: () => void;
}) {
  const [servings, setServings] = useState(1);
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    const id = await logFood(ctx, food.ref, { servings, meal });
    if (id !== undefined) onAdded(id, food.name);
    else setBusy(false);
  };

  return (
    <View style={{ padding: spacing.lg, gap: spacing.md }}>
      <RulerWheel
        label="Servings"
        accessibilityLabel={`Servings of ${food.name}`}
        value={servings}
        onChange={setServings}
        min={food.step}
        max={LIMITS.servings}
        step={food.step}
        color={MEALS_COLOR}
        formatValue={(v) => `${formatServings(v)} ×`}
      />
      <Txt variant="headline" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {nutrition(food.protein * servings, food.calories * servings)}
      </Txt>
      <Button title="Add" icon="checkmark" color={MEALS_COLOR} disabled={busy} onPress={() => void add()} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Button
          title={food.favourite ? '★ Favourite' : '☆ Favourite'}
          kind="plain"
          color={MEALS_COLOR}
          onPress={() => void setFavourite(ctx, food, !food.favourite)}
        />
        <Button
          title={typeof food.ref === 'number' ? 'Edit' : 'Save edited copy'}
          kind="plain"
          color={MEALS_COLOR}
          onPress={onEdit}
        />
      </View>
    </View>
  );
}

/** The wheels stop well short of the typing limits to stay easy to spin. */
const WHEEL = { protein: { max: 200, step: 1 }, calories: { max: 3000, step: 10 } };

function QuickAdd({ ctx, meal, onAdded }: { ctx: ModuleContext; meal?: MealSlot; onAdded: (id: number, what: string) => void }) {
  const t = useTheme();
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState('');
  const [protein, setProtein] = useState('');
  const [calories, setCalories] = useState('');
  const [error, setError] = useState('');

  const toggle = () => {
    // The wheels show what was typed, exactly, until one is moved. Only text that isn't a number is dropped.
    if (typing) {
      if (parseAmount(protein, LIMITS.protein) === null) setProtein('');
      if (parseAmount(calories, LIMITS.calories) === null) setCalories('');
    }
    setError('');
    setTyping(!typing);
  };

  const submit = async () => {
    const a = amounts(protein, calories);
    if (!a) return setError(BAD_NUMBERS);
    if (!a.protein && !a.calories) return setError('Enter protein or calories.');
    setError('');
    setName('');
    setProtein('');
    setCalories('');
    const id = await addEntry(ctx, { name, ...a, meal });
    onAdded(id, name.trim() || 'quick add');
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row' }}>
        <Field label="Name (optional)" value={name} onChangeText={setName} />
      </View>
      {typing ? (
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Field label="Protein (g)" numeric value={protein} onChangeText={setProtein} />
          <Field label="Calories (kcal)" numeric value={calories} onChangeText={setCalories} />
        </View>
      ) : (
        <>
          <RulerWheel
            label="Protein"
            accessibilityLabel="Protein to add"
            value={parseAmount(protein, LIMITS.protein) ?? 0}
            onChange={(v) => setProtein(String(v))}
            {...WHEEL.protein}
            color={MEALS_COLOR}
            formatValue={(v) => `${formatAmount(v)} g`}
          />
          <RulerWheel
            label="Calories"
            accessibilityLabel="Calories to add"
            value={parseAmount(calories, LIMITS.calories) ?? 0}
            onChange={(v) => setCalories(String(v))}
            {...WHEEL.calories}
            color={MEALS_COLOR}
            formatValue={(v) => `${formatAmount(v)} kcal`}
          />
        </>
      )}
      {error ? <Txt variant="caption" color={t.danger}>{error}</Txt> : null}
      <Button title="Add" color={MEALS_COLOR} onPress={() => void submit()} />
      <Button title={typing ? 'Use wheels' : 'Type instead'} kind="plain" color={t.textSecondary} onPress={toggle} />
    </Card>
  );
}

function FoodForm({ ctx, id, initial, onDone }: Editing & { ctx: ModuleContext; onDone: () => void }) {
  const t = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [protein, setProtein] = useState(initial ? formatAmount(initial.protein) : '');
  const [calories, setCalories] = useState(initial ? formatAmount(initial.calories) : '');
  const [favourite, setFavourite] = useState(!!initial?.favourite);
  const [error, setError] = useState('');

  const save = async () => {
    const a = amounts(protein, calories);
    if (!name.trim()) return setError('Give the food a name.');
    if (!a) return setError(BAD_NUMBERS);
    const input = { name, ...a, favourite };
    if (id !== undefined) await updateFood(ctx, id, input);
    else await createFood(ctx, input);
    onDone();
  };

  return (
    <FormScreen>
      <Card>
        <Txt variant="headline">{id !== undefined ? 'Edit food' : 'New food'}</Txt>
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
      {id !== undefined ? (
        <Button title="Remove from saved foods" kind="danger" onPress={() => void archiveFood(ctx, id).then(onDone)} />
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
