import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, HistoryButton, Icon, IconButton, Txt } from '@/core/ui/primitives';
import { dialCentre, DialWheel } from '@/core/ui/wheels';

import { addWater, MODULE_ID, targetFor, totalFor, undoLast } from './data';
import { expectedBy, formatMlPlain } from './logic';

export const WATER_COLOR = '#3B9BE8';

const CLICK_ML = 50;
const TURN_ML = 1000;
const MAX_ML = 2000;

export function WaterCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  /** Dialled in but not logged yet, so brushing the wheel never logs anything. */
  const [dialled, setDialled] = useState({ ml: 0, dateKey });
  // An amount left on the wheel overnight belongs to yesterday.
  const pending = dialled.dateKey === dateKey ? dialled.ml : 0;
  /** Set by the first tap on Log until the wheel moves again, so a double tap logs once. */
  const claimed = useRef(false);
  const setPending = (ml: number) => {
    claimed.current = false;
    setDialled({ ml, dateKey });
  };
  /** Adds run one after another, so each sees the total the one before it left. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    const target = targetFor(ctx, day);
    const { total } = await totalFor(ctx, dateKey);
    return { target, total, expected: expectedBy(day.window, target, new Date()), training: day.dayTypes.includes('training') };
  }, [dateKey, refreshKey]);

  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;
  const { target, total, expected, training } = data;

  const s = ctx.settings.all();
  const quick = [s.quickAdd1, s.quickAdd2, s.quickAdd3] as number[];
  const behind = total < target && total < expected;
  const status = total >= target ? 'Goal reached 🎉' : behind ? `${formatMlPlain(expected - total)} behind pace` : 'On pace';

  const log = (ml: number) => {
    const add = async () => {
      const before = (await totalFor(ctx, dateKey)).total;
      await addWater(ctx, ml, 'app');
      const after = (await totalFor(ctx, dateKey)).total;
      haptics.success();
      // A second one marks the moment the goal is reached.
      if (before < target && after >= target) setTimeout(haptics.success, 450);
    };
    const result = queue.current.then(add);
    queue.current = result.catch(() => undefined);
    return result;
  };
  const logPending = () => {
    if (claimed.current || !pending) return;
    const ml = pending;
    setPending(0);
    claimed.current = true;
    // Hand the amount back if it could not be saved.
    log(ml).catch(() => setPending(ml));
  };

  const size = Math.max(200, Math.min(248, width - 4 * spacing.lg));

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name="drop.fill" size={20} color={WATER_COLOR} />
        <View style={{ flex: 1 }}>
          <Txt variant="headline">Water</Txt>
          <Txt variant="caption" color={behind ? t.danger : t.textSecondary}>
            {status}
            {training ? ' · training day' : ''}
          </Txt>
        </View>
        <IconButton
          icon="arrow.uturn.backward"
          accessibilityLabel="Undo last water entry"
          disabled={total === 0}
          onPress={() => void undoLast(ctx, dateKey)}
        />
        <HistoryButton
          of="Water"
          onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'history' } })}
        />
      </View>

      <View style={{ alignItems: 'center' }}>
        <DialWheel
          value={pending}
          onChange={setPending}
          max={MAX_ML}
          step={CLICK_ML}
          perTurn={TURN_ML}
          progress={target ? total / target : 0}
          size={size}
          color={WATER_COLOR}
          accessibilityLabel="Water to add"
          formatValue={formatMlPlain}>
          <View
            accessible
            accessibilityLabel={`${formatMlPlain(total)} of ${formatMlPlain(target)} today`}
            style={{ width: dialCentre(size), alignItems: 'center' }}>
            <Txt variant="big" numberOfLines={1} fit maxScale={1.1} color={pending ? WATER_COLOR : undefined}>
              {pending ? `+${pending}` : total.toLocaleString('en-US')}
            </Txt>
            <Txt variant="caption" numberOfLines={2} fit maxScale={1.2} style={{ textAlign: 'center' }}>
              {pending ? `ml to add\n${total.toLocaleString('en-US')} / ${formatMlPlain(target)}` : `of ${formatMlPlain(target)}`}
            </Txt>
          </View>
        </DialWheel>
      </View>

      {/* Both rows always stay put, so a second tap never lands on a different button. */}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          title={pending ? `Log ${formatMlPlain(pending)}` : 'Turn the wheel to add'}
          color={WATER_COLOR}
          disabled={!pending}
          style={{ flex: 1 }}
          onPress={logPending}
        />
        <IconButton icon="xmark" accessibilityLabel="Clear the amount" disabled={!pending} onPress={() => setPending(0)} />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {quick.map((ml, i) => (
          <Button
            key={i}
            title={`+${ml}`}
            accessibilityLabel={`Add ${formatMlPlain(ml)}`}
            kind="soft"
            color={WATER_COLOR}
            style={{ flex: 1, paddingHorizontal: spacing.xs }}
            onPress={() => void log(ml).catch(() => undefined)}
          />
        ))}
      </View>
    </Card>
  );
}
