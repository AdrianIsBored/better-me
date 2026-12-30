import { View } from 'react-native';

import { useAsync, useCore, useRefreshKey } from '@/core/CoreProvider';
import { spacing } from '@/core/theme';
import { formatClock, fromDateKey } from '@/core/time';
import { Button, Card, ProgressRing, Screen, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

/** Today: overall progress, the "I'm up" button, and every enabled module's card. */
export default function TodayScreen() {
  const core = useCore();
  const refreshKey = useRefreshKey();
  const today = useToday();

  const data = useAsync(async () => {
    const day = await core.schedule.getDayInfo(today);
    const summaries = await core.todaySummaries(today);
    const ratios = summaries.map((s) => (s.summary.target ? Math.min(1, s.summary.value / s.summary.target) : 0));
    const overall = ratios.length ? ratios.reduce((a, b) => a + b, 0) / ratios.length : 0;
    const streak = await core.overallStreak(today);
    return { day, overall, streak: streak.current, goals: summaries.length, met: ratios.filter((r) => r >= 1).length };
  }, [today, refreshKey]);

  const cards = core.registry.enabledModules().filter((m) => m.TodayCard);
  const date = fromDateKey(today).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Screen title="Today" eyebrow={date}>
      {data ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
            <ProgressRing progress={data.overall} size={72}>
              <Txt variant="headline" maxScale={1.2}>{Math.round(data.overall * 100)}%</Txt>
            </ProgressRing>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="headline">{data.goals ? `${data.met} of ${data.goals} goals done` : 'No goals today'}</Txt>
              {data.streak > 0 ? <Txt variant="secondary">🔥 {data.streak}-day streak</Txt> : null}
              {data.day.awakeTapped ? <Txt variant="caption">Up since {formatClock(data.day.window.start)}</Txt> : null}
            </View>
          </View>
          {!data.day.awakeTapped ? (
            <Button title="I'm up" icon="sunrise.fill" onPress={() => void core.schedule.markAwake()} />
          ) : null}
        </Card>
      ) : null}

      {cards.map(({ id, TodayCard }) =>
        TodayCard ? <TodayCard key={id} ctx={core.ctx(id)} dateKey={today} refreshKey={refreshKey} /> : null,
      )}

      {cards.length === 0 ? (
        <Txt variant="secondary" style={{ textAlign: 'center', marginTop: spacing.xl }}>
          Nothing here yet. Turn modules on in Settings.
        </Txt>
      ) : null}
    </Screen>
  );
}
