import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { textIn } from '@/core/ui/contrast';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, HistoryButton, Icon, IconButton, Txt } from '@/core/ui/primitives';
import { dialCentre, DialWheel } from '@/core/ui/wheels';

import { MEALS_COLOR } from './colors';
import { addEntry, calorieGoal, entriesFor, MODULE_ID, suggestedSlot, targetFor, totalsFor, undoLast } from './data';
import { foodIcon } from './foodIcons';
import { MEAL_LABEL, MEAL_SLOTS, type MealSlot } from './logic';

type Metric = 'protein' | 'calories';
const DIAL = {
  protein: { step: 1, perTurn: 30, max: 200, unit: 'g', label: 'Protein' },
  calories: { step: 25, perTurn: 500, max: 3000, unit: 'kcal', label: 'Calories' },
} as const;

const NOTHING = { protein: 0, calories: 0 };
/** Log turns into Add food in the same place, so a double tap must not open the menu. */
const SETTLE_MS = 600;

const openMenu = (meal?: MealSlot) =>
  router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'add', ...(meal ? { meal } : {}) } });

export function MealsCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [metric, setMetric] = useState<Metric>('protein');
  /** Dialled in but not logged yet. What was left overnight belongs to yesterday. */
  const [dialled, setDialled] = useState({ ...NOTHING, dateKey });
  const pending = dialled.dateKey === dateKey ? dialled : NOTHING;
  const settling = useRef(false);

  const data = useAsync(async () => {
    const entries = await entriesFor(ctx, dateKey);
    return {
      entries,
      target: targetFor(ctx, await ctx.schedule.getDayInfo(dateKey)),
      totals: await totalsFor(ctx, dateKey),
      next: await suggestedSlot(ctx),
    };
  }, [dateKey, refreshKey]);

  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;
  const { entries, target, totals, next } = data;
  const goal = { protein: target, calories: calorieGoal(ctx) };
  const dial = DIAL[metric];
  const left = target - totals.protein;
  const waiting = pending.protein > 0 || pending.calories > 0;

  const set = (value: number) => setDialled({ ...pending, [metric]: value, dateKey });
  const log = () => {
    if (settling.current) return;
    settling.current = true;
    setTimeout(() => (settling.current = false), SETTLE_MS);
    const { protein, calories } = pending;
    setDialled({ ...NOTHING, dateKey });
    addEntry(ctx, { protein, calories }).then(haptics.success, () => setDialled({ protein, calories, dateKey }));
  };
  const add = (meal?: MealSlot) => {
    if (!settling.current) openMenu(meal);
  };

  const size = Math.max(200, Math.min(248, width - 4 * spacing.lg));
  const amount = (m: Metric) => `${pending[m].toLocaleString('en-US')} ${DIAL[m].unit}`;
  const summary = (['protein', 'calories'] as const).filter((m) => pending[m]).map(amount).join(' · ');

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name="fork.knife" size={20} color={MEALS_COLOR} />
        <View style={{ flex: 1 }}>
          <Txt variant="headline">Meals</Txt>
          <Txt variant="caption">{left > 0 ? `${left} g of protein to go` : 'Protein goal reached 🎉'}</Txt>
        </View>
        <IconButton
          icon="arrow.uturn.backward"
          accessibilityLabel="Undo the last thing logged"
          disabled={!entries.length}
          onPress={() => void undoLast(ctx, dateKey)}
        />
        <HistoryButton
          of="Meals"
          onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'history' } })}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {(['protein', 'calories'] as const).map((m) => (
          <Chip key={m} label={DIAL[m].label} fill color={MEALS_COLOR} selected={m === metric} onPress={() => setMetric(m)} />
        ))}
      </View>

      <View style={{ alignItems: 'center' }}>
        <DialWheel
          key={metric}
          value={pending[metric]}
          onChange={set}
          max={dial.max}
          step={dial.step}
          perTurn={dial.perTurn}
          progress={goal[metric] ? totals[metric] / goal[metric]! : 0}
          size={size}
          color={MEALS_COLOR}
          accessibilityLabel={`${dial.label} to add`}
          formatValue={(v) => `${v} ${dial.unit}`}>
          <View
            accessible
            accessibilityLabel={`${totals[metric]}${goal[metric] ? ` of ${goal[metric]}` : ''} ${dial.unit} today`}
            style={{ width: dialCentre(size), alignItems: 'center' }}>
            <Txt variant="big" numberOfLines={1} fit maxScale={1.1} color={pending[metric] ? textIn(MEALS_COLOR, t) : undefined}>
              {pending[metric] ? `+${pending[metric]}` : totals[metric].toLocaleString('en-US')}
            </Txt>
            <Txt variant="caption" numberOfLines={2} fit maxScale={1.2} style={{ textAlign: 'center' }}>
              {pending[metric]
                ? `${dial.unit} to add\n${totals[metric].toLocaleString('en-US')} so far`
                : goal[metric]
                  ? `of ${goal[metric]!.toLocaleString('en-US')} ${dial.unit}`
                  : `${dial.unit} today`}
            </Txt>
          </View>
        </DialWheel>
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {MEAL_SLOTS.map((m) => (
          <MealTile
            key={m}
            name={MEAL_LABEL[m]}
            icons={[...new Set(entries.filter((e) => e.meal === m).reverse().map((e) => foodIcon(e.name)))]}
            protein={Math.round(entries.filter((e) => e.meal === m).reduce((n, e) => n + e.protein, 0))}
            now={m === next}
            onPress={() => add(m)}
          />
        ))}
      </View>

      {waiting ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button title="Cancel" kind="plain" color={t.textSecondary} onPress={() => setDialled({ ...NOTHING, dateKey })} />
          <Button title={`Log ${summary}`} color={MEALS_COLOR} style={{ flex: 1 }} onPress={log} />
        </View>
      ) : (
        <Button title="Add food" icon="plus" color={MEALS_COLOR} onPress={() => add()} />
      )}
    </Card>
  );
}

/** One meal of the day: what was eaten, or a plus. Opens the menu for that meal. */
function MealTile({ name, icons, protein, now, onPress }: { name: string; icons: string[]; protein: number; now: boolean; onPress: () => void }) {
  const t = useTheme();
  const eaten = icons.length > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={eaten ? `${name}, ${protein} grams of protein. Add more` : `${name}, nothing logged. Add food`}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 72,
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm,
        paddingHorizontal: 2,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        borderWidth: 1.5,
        borderColor: now ? MEALS_COLOR : 'transparent',
        backgroundColor: eaten ? `${MEALS_COLOR}22` : t.track,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Txt variant="caption" numberOfLines={1} fit maxScale={1.1} style={{ fontSize: 12 }}>{name}</Txt>
      {eaten ? (
        <Txt numberOfLines={1} maxScale={1.1} style={{ fontSize: 17 }}>{icons.slice(0, icons.length > 3 ? 2 : 3).join('')}{icons.length > 3 ? '…' : ''}</Txt>
      ) : (
        <Icon name="plus" size={16} color={t.textSecondary} />
      )}
      <Txt variant="caption" maxScale={1.1} style={{ fontSize: 12 }}>{eaten ? `${protein} g` : ' '}</Txt>
    </Pressable>
  );
}
