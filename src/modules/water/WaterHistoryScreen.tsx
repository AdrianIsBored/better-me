import { View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { addDays, formatClock, fromDateKey } from '@/core/time';
import { spacing, useTheme } from '@/core/theme';
import { Card, Group, IconButton, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

import { dailyTotals, deleteWater, entriesFor, targetFor } from './data';
import { formatMlPlain } from './logic';
import { WATER_COLOR } from './WaterCard';

export function WaterHistoryScreen({ ctx }: { ctx: ModuleContext }) {
  const t = useTheme();
  const refresh = useRefreshKey();
  const today = useToday();

  const data = useAsync(async () => {
    const entries = await entriesFor(ctx, today);
    const from = addDays(today, -6);
    const totals = await dailyTotals(ctx, from, today);
    const target = targetFor(ctx, await ctx.schedule.getDayInfo(today));
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(from, i);
      return { date: d, total: totals.find((x) => x.date === d)?.total ?? 0 };
    });
    const streak = await ctx.progress.streak('water', today);
    return { entries, week, target, streak };
  }, [refresh]);

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  const max = Math.max(data.target, ...data.week.map((w) => w.total));

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="headline">Last 7 days</Txt>
          <Txt variant="caption">🔥 {data.streak.current}-day streak</Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: spacing.sm }}>
          {data.week.map((w) => (
            <View key={w.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: '70%',
                  height: Math.max(4, (w.total / max) * 96),
                  borderRadius: 6,
                  backgroundColor: w.total >= data.target ? WATER_COLOR : `${WATER_COLOR}66`,
                }}
              />
              <Txt variant="caption" maxScale={1.3}>{fromDateKey(w.date).toLocaleDateString(undefined, { weekday: 'narrow' })}</Txt>
            </View>
          ))}
        </View>
      </Card>

      <SectionTitle>Today</SectionTitle>
      {data.entries.length === 0 ? (
        <Txt variant="secondary" style={{ marginLeft: spacing.xs }}>Nothing logged yet.</Txt>
      ) : (
        <Group>
          {data.entries.map((e, i) => (
            <Row
              key={e.id}
              title={formatMlPlain(e.ml)}
              subtitle={`${formatClock(new Date(e.ts))}${e.source === 'notification' ? ' · from notification' : ''}`}
              last={i === data.entries.length - 1}
              right={
                <IconButton
                  icon="trash"
                  size={17}
                  color={t.danger}
                  accessibilityLabel={`Delete ${formatMlPlain(e.ml)}`}
                  onPress={() => void deleteWater(ctx, e.id)}
                />
              }
            />
          ))}
        </Group>
      )}
    </Screen>
  );
}
