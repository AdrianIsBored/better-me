import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAsync, useCore, useRefreshKey } from '@/core/CoreProvider';
import { formatClock, toDateKey } from '@/core/time';
import { spacing, useTheme } from '@/core/theme';
import { Button, Card, ProgressRing, Screen, Txt } from '@/core/ui/primitives';

/** Today: overall progress, the "I'm up" button, and every enabled module's card. */
export default function TodayScreen() {
  const core = useCore();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const refreshKey = useRefreshKey();
  const today = useToday();

  const data = useAsync(async () => {
    const day = await core.schedule.getDayInfo(today);
    const summaries = await core.todaySummaries(today);
    const ratios = summaries.map((s) => (s.summary.target ? Math.min(1, s.summary.value / s.summary.target) : 0));
    const overall = ratios.length ? ratios.reduce((a, b) => a + b, 0) / ratios.length : 0;
    const streak = await core.progress.overallStreak(
      summaries.map((s) => s.module.id),
      today,
    );
    return { day, overall, streak, goals: summaries.length, met: ratios.filter((r) => r >= 1).length };
  }, [today, refreshKey]);

  const modules = core.registry.enabledModules();
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Screen>
      <View style={{ paddingTop: insets.top, gap: 2 }}>
        <Txt variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>{dateLabel}</Txt>
        <Txt variant="big">Today</Txt>
      </View>

      {data ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
            <ProgressRing progress={data.overall} size={84} stroke={9}>
              <Txt variant="headline">{Math.round(data.overall * 100)}%</Txt>
            </ProgressRing>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="headline">
                {data.met} of {data.goals} goals done
              </Txt>
              <Txt variant="secondary">
                {data.streak.current > 0 ? `🔥 ${data.streak.current}-day streak` : 'Start a streak today'}
                {data.streak.best > data.streak.current ? ` · best ${data.streak.best}` : ''}
              </Txt>
              {data.day.awakeTapped ? (
                <Txt variant="caption">Up since {formatClock(data.day.window.start)} · reminders until {formatClock(data.day.window.end)}</Txt>
              ) : null}
            </View>
          </View>
          {!data.day.awakeTapped ? (
            <Button title="I'm up" icon="sunrise.fill" onPress={() => void core.schedule.markAwake()} />
          ) : null}
        </Card>
      ) : null}

      {modules.map((m) => (
        <m.TodayCard key={m.id} ctx={core.ctx(m.id)} dateKey={today} refreshKey={refreshKey} />
      ))}

      {modules.length === 0 ? (
        <Txt variant="secondary" style={{ textAlign: 'center', marginTop: spacing.xl, color: t.textSecondary }}>
          No modules are switched on. Turn some on in Settings.
        </Txt>
      ) : null}
    </Screen>
  );
}

/** Today's date key, updating at midnight while the app is open. */
function useToday(): string {
  const core = useCore();
  const [today, setToday] = useState(() => toDateKey(new Date()));
  useEffect(() => {
    const check = () => setToday(toDateKey(new Date()));
    const off = core.events.on('app:foreground', check);
    const timer = setInterval(check, 60_000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [core]);
  return today;
}
