import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { ModuleContext, TodayCardProps } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import type { DateKey } from '@/core/time';
import { DetailLinks } from '@/core/ui/DetailLinks';
import { DialTile } from '@/core/ui/DialTile';
import { haptics } from '@/core/ui/haptics';
import { Button, Txt } from '@/core/ui/primitives';

import { addWater, MODULE_ID, targetFor, totalFor, undoLast } from './data';
import { expectedBy, formatMlPlain } from './logic';

export const WATER_COLOR = '#3B9BE8';

const CLICK_ML = 50;
const TURN_ML = 1000;
const MAX_ML = 2000;

/** Adds run one after another, so each sees the total the one before it left. */
let queue: Promise<unknown> = Promise.resolve();

function log(ctx: ModuleContext, date: DateKey, ml: number): Promise<void> {
  const result = queue.then(async () => {
    const target = targetFor(ctx, await ctx.schedule.getDayInfo(date));
    const before = (await totalFor(ctx, date)).total;
    await addWater(ctx, ml, 'app');
    const after = (await totalFor(ctx, date)).total;
    haptics.success();
    // A second one marks the moment the goal is reached.
    if (before < target && after >= target) setTimeout(haptics.success, 450);
  });
  queue = result.catch(() => undefined);
  return result;
}

const quickAdds = (ctx: ModuleContext) => {
  const s = ctx.settings.all();
  return [s.quickAdd1, s.quickAdd2, s.quickAdd3] as number[];
};

export function WaterDial({ ctx, dateKey, refreshKey, open, onToggle, size }: TodayCardProps & { size: number }) {
  const t = useTheme();
  /** Dialled in but not logged yet, so brushing the wheel never logs anything. */
  const [pending, setPending] = useState(0);
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    const target = targetFor(ctx, day);
    return { quick: quickAdds(ctx)[1], target, total: (await totalFor(ctx, dateKey)).total, expected: expectedBy(day.window, target, new Date()) };
  }, [dateKey, refreshKey]);
  const { total, target, expected, quick } = data ?? { total: 0, target: 0, expected: 0, quick: 0 };
  const behind = total < target && total < expected;

  return (
    <DialTile
      title="Water"
      // Blank while loading, so nothing jumps.
      status={!data ? '\u00A0' : total >= target ? 'Goal reached 🎉' : behind ? `${formatMlPlain(expected - total)} behind` : 'On pace'}
      statusColor={behind ? t.danger : undefined}
      color={WATER_COLOR}
      size={size}
      dial={{
        value: pending,
        onChange: setPending,
        max: MAX_ML,
        step: CLICK_ML,
        perTurn: TURN_ML,
        progress: target ? total / target : 0,
        accessibilityLabel: 'Water to add',
        formatValue: formatMlPlain,
      }}
      amount={pending ? `+${pending}` : total.toLocaleString('en-US')}
      caption={pending ? 'ml to add' : `of ${formatMlPlain(target)}`}
      spoken={`${formatMlPlain(total)} of ${formatMlPlain(target)} today`}
      log={
        pending
          ? {
              title: `Log ${formatMlPlain(pending)}`,
              onLog: () => {
                setPending(0);
                // Hand the amount back if it could not be saved.
                log(ctx, dateKey, pending).catch(() => setPending(pending));
              },
              onClear: () => setPending(0),
            }
          : null
      }
      quick={{
        title: quick ? `+${formatMlPlain(quick)}` : '\u00A0',
        accessibilityLabel: `Add ${formatMlPlain(quick)} of water`,
        onPress: () => {
          if (quick) log(ctx, dateKey, quick).catch(() => undefined);
        },
      }}
      open={open}
      onToggle={onToggle}
    />
  );
}

export function WaterDetails({ ctx, dateKey, refreshKey }: Pick<TodayCardProps, 'ctx' | 'dateKey' | 'refreshKey'>) {
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    // The middle amount is already the button under the dial.
    const others = quickAdds(ctx).filter((_, i) => i !== 1);
    return { others, total: (await totalFor(ctx, dateKey)).total, training: day.dayTypes.includes('training') };
  }, [dateKey, refreshKey]);
  return (
    <>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {(data?.others ?? []).map((ml, i) => (
          <Button
            key={i}
            title={`+${ml}`}
            accessibilityLabel={`Add ${formatMlPlain(ml)} of water`}
            kind="soft"
            color={WATER_COLOR}
            maxScale={1.4}
            style={{ flex: 1, minHeight: 48, paddingHorizontal: spacing.xs }}
            onPress={() => void log(ctx, dateKey, ml).catch(() => undefined)}
          />
        ))}
      </View>
      {data?.training ? <Txt variant="caption">Gym day: your goal is a little higher.</Txt> : null}
      <DetailLinks
        of="Water"
        color={WATER_COLOR}
        canUndo={!!data?.total}
        onUndo={() => void undoLast(ctx, dateKey)}
        onHistory={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'history' } })}
      />
    </>
  );
}
