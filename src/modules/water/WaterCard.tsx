import { router } from 'expo-router';
import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { Button, Card, Icon, ProgressRing, Txt } from '@/core/ui/primitives';

import { addWater, MODULE_ID, targetFor, totalFor, undoLast } from './data';
import { expectedBy, formatMlPlain } from './logic';

export const WATER_COLOR = '#3B9BE8';

export function WaterCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const t = useTheme();
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    const target = targetFor(ctx, day);
    const { total } = await totalFor(ctx, dateKey);
    const expected = expectedBy(day.window, target, new Date());
    return { target, total, expected, training: day.dayTypes.includes('training') };
  }, [dateKey, refreshKey]);

  const s = ctx.settings.all();
  const quick = [s.quickAdd1, s.quickAdd2, s.quickAdd3] as number[];
  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;

  const ratio = data.target ? data.total / data.target : 0;
  const diff = data.total - data.expected;
  const status =
    data.total >= data.target ? 'Goal reached 🎉' : diff >= 0 ? 'On pace' : `${formatMlPlain(-diff)} behind pace`;

  return (
    <Card onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen: 'history' } })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <ProgressRing progress={ratio} size={72} color={WATER_COLOR}>
          <Icon name="drop.fill" size={24} color={WATER_COLOR} />
        </ProgressRing>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="headline">Water</Txt>
          <Txt variant="title" style={{ fontVariant: ['tabular-nums'] }}>
            {formatMlPlain(data.total)}
            <Txt variant="secondary"> / {formatMlPlain(data.target)}</Txt>
          </Txt>
          <Txt variant="caption" color={diff < 0 && data.total < data.target ? t.danger : t.textSecondary}>
            {status}
            {data.training ? ' · training day' : ''}
          </Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {quick.map((ml, i) => (
          <Button
            key={i}
            title={`+${ml}`}
            kind="soft"
            color={WATER_COLOR}
            style={{ flex: 1, paddingHorizontal: 0 }}
            onPress={() => void addWater(ctx, ml, 'app')}
          />
        ))}
        <Button title="" icon="arrow.uturn.backward" kind="plain" color={t.textSecondary} onPress={() => void undoLast(ctx, dateKey)} />
      </View>
    </Card>
  );
}
