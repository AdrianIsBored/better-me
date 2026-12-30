import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { ModuleContext, TodayCardProps } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { DetailLinks } from '@/core/ui/DetailLinks';
import { DialTile } from '@/core/ui/DialTile';
import { haptics } from '@/core/ui/haptics';
import { Icon, Txt } from '@/core/ui/primitives';

import { MEALS_COLOR } from './colors';
import { addEntry, calorieGoal, entriesFor, mealOffsets, MODULE_ID, suggestedSlot, targetFor, totalsFor, undoLast } from './data';
import { foodIcon } from './foodIcons';
import { dueMeal, MEAL_LABEL, MEAL_SLOTS, type MealSlot } from './logic';

type Metric = 'protein' | 'calories';
const DIAL = {
  protein: { step: 1, perTurn: 30, max: 200, unit: 'g', label: 'Protein' },
  calories: { step: 25, perTurn: 500, max: 3000, unit: 'kcal', label: 'Calories' },
} as const;
const METRICS = ['protein', 'calories'] as const;

const NOTHING = { protein: 0, calories: 0 };
/** A double tap must not open the menu twice. */
const SETTLE_MS = 600;

/** What the dial on Today counts. Remembered, since most people only care about one. Read it while loading: settings read while drawing don't refresh. */
const metricOf = (ctx: ModuleContext) => ctx.settings.getState<Metric>('dialMetric', 'protein');

function useOpenMenu() {
  const settling = useRef(false);
  return (meal?: MealSlot) => {
    if (settling.current) return;
    settling.current = true;
    setTimeout(() => (settling.current = false), SETTLE_MS);
    router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'add', ...(meal ? { meal } : {}) } });
  };
}

export function MealsDial({ ctx, dateKey, refreshKey, open, onToggle, size }: TodayCardProps & { size: number }) {
  const openMenu = useOpenMenu();
  /** Dialled in but not logged yet. Both can be, by switching what the dial counts. */
  const [pending, setPending] = useState(NOTHING);
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    const target = targetFor(ctx, day);
    const logged = new Set((await entriesFor(ctx, dateKey)).map((e) => e.meal));
    const due = dueMeal({ window: day.window, now: new Date(), offsets: mealOffsets(ctx), logged });
    return { due, metric: metricOf(ctx), goal: { protein: target, calories: calorieGoal(ctx) }, totals: await totalsFor(ctx, dateKey) };
  }, [dateKey, refreshKey]);

  const metric = data?.metric ?? 'protein';
  const dial = DIAL[metric];
  const goal = data?.goal[metric] ?? 0;
  const total = data?.totals[metric] ?? 0;
  const text = (n: number, m: Metric = metric) => `${n.toLocaleString('en-US')} ${DIAL[m].unit}`;
  const waiting = METRICS.filter((m) => pending[m]);
  // Names the meal while it is time for one.
  const due = data?.due ?? undefined;
  const add = due ? `Add ${MEAL_LABEL[due].toLowerCase()}` : 'Add food';
  let status = '\u00A0';
  if (data) status = !goal ? 'So far today' : total >= goal ? 'Goal reached 🎉' : `${text(goal - total)} to go`;

  return (
    <DialTile
      title={dial.label}
      status={status}
      color={MEALS_COLOR}
      size={size}
      dial={{
        value: pending[metric],
        onChange: (value) => setPending({ ...pending, [metric]: value }),
        max: dial.max,
        step: dial.step,
        perTurn: dial.perTurn,
        progress: goal ? total / goal : 0,
        accessibilityLabel: `${dial.label} to add`,
        formatValue: (v) => text(v),
      }}
      amount={pending[metric] ? `+${pending[metric]}` : total.toLocaleString('en-US')}
      caption={pending[metric] ? `${dial.unit} to add` : goal ? `of ${text(goal)}` : dial.unit}
      spoken={`${text(total)}${goal ? ` of ${text(goal)}` : ''} today`}
      log={
        waiting.length
          ? {
              title: `Log ${waiting.map((m) => text(pending[m], m)).join(' · ')}`,
              onLog: () => {
                setPending(NOTHING);
                // Hand the amounts back if they could not be saved.
                addEntry(ctx, { protein: pending.protein, calories: pending.calories }).then(haptics.success, () => setPending(pending));
              },
              onClear: () => setPending(NOTHING),
            }
          : null
      }
      quick={{ title: add, accessibilityLabel: add, onPress: () => openMenu(due) }}
      open={open}
      onToggle={onToggle}
    />
  );
}

export function MealsDetails({ ctx, dateKey, refreshKey }: Pick<TodayCardProps, 'ctx' | 'dateKey' | 'refreshKey'>) {
  const openMenu = useOpenMenu();
  const data = useAsync(async () => ({ entries: await entriesFor(ctx, dateKey), next: await suggestedSlot(ctx), metric: metricOf(ctx) }), [dateKey, refreshKey]);
  const entries = data?.entries ?? [];
  const metric = data?.metric;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {MEAL_SLOTS.map((m) => {
          const eaten = entries.filter((e) => e.meal === m);
          return (
            <MealTile
              key={m}
              name={MEAL_LABEL[m]}
              icons={[...new Set(eaten.map((e) => foodIcon(e.name)).reverse())]}
              protein={Math.round(eaten.reduce((n, e) => n + e.protein, 0))}
              now={m === data?.next}
              onPress={() => openMenu(m)}
            />
          );
        })}
      </View>
      <View style={{ gap: spacing.xs }}>
        <Txt variant="caption">The dial counts</Txt>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {METRICS.map((m) => (
            <Chip
              key={m}
              label={DIAL[m].label}
              accessibilityLabel={`The dial counts ${m}`}
              fill
              color={MEALS_COLOR}
              selected={m === metric}
              onPress={() => void ctx.settings.setState('dialMetric', m)}
            />
          ))}
        </View>
      </View>
      <DetailLinks
        of="Meals"
        color={MEALS_COLOR}
        canUndo={entries.length > 0}
        onUndo={() => void undoLast(ctx, dateKey)}
        onHistory={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'history' } })}
      />
    </>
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
