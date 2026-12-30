import { Stack } from 'expo-router';
import { View } from 'react-native';

import { useAsync, useCore, useRefreshKey } from '@/core/CoreProvider';
import { spacing, useTheme } from '@/core/theme';
import { fromDateKey, type DateKey } from '@/core/time';
import { Card, Icon, Screen, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';
import { YearGrid } from '@/core/ui/YearGrid';
import { goalLevel, gridStart } from '@/core/ui/yearGridLogic';

/** A year of days, darkest where every goal was met. */
export default function DaysScreen() {
  const core = useCore();
  const t = useTheme();
  const refresh = useRefreshKey();
  const today = useToday();
  const data = useAsync(async () => {
    await core.recordToday();
    const modules = core.registry.enabledModules().filter((m) => m.dailySummary);
    const ids = modules.map((m) => m.id);
    return {
      modules,
      days: await core.progress.days(ids, gridStart(today)),
      streak: await core.overallStreak(today),
    };
  }, [refresh, today]);

  const name = (d: DateKey) => fromDateKey(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const score = (d: DateKey) => {
    const goals = data?.days.get(d) ?? [];
    return { goals, met: goals.filter((g) => g.met).length };
  };
  const levels = new Map([...(data?.days.keys() ?? [])].map((d) => [d, goalLevel(score(d).met, score(d).goals.length)]));
  const perfect = [...levels.values()].filter((l) => l === 4).length;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Your days' }} />
      {data ? (
        <Card>
          <View>
            <Txt variant="headline">{perfect} perfect {perfect === 1 ? 'day' : 'days'} in the last year</Txt>
            <Txt variant="caption">Streak: {data.streak.current} · Best: {data.streak.best}</Txt>
          </View>
          <YearGrid
            today={today}
            levels={levels}
            color={t.success}
            label={`Your days, ${perfect} perfect in the last year`}
            describe={(d) => {
              const { goals, met } = score(d);
              return `${name(d)} · ${goals.length ? `${met} of ${goals.length} goals` : 'nothing recorded'}`;
            }}
            hint="Darkest means every goal was met. Tap a day to see which.">
            {(d) => (
              <View style={{ gap: spacing.sm }}>
                {score(d).goals.map((g) => {
                  const m = data.modules.find((x) => x.id === g.moduleId);
                  return (
                    <View key={g.moduleId} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <Icon name={g.met ? 'checkmark.circle.fill' : 'circle'} size={18} color={g.met ? m?.color : t.textTertiary} />
                      <Txt>{m?.name}</Txt>
                      <Txt variant="caption">{g.met ? 'Goal met' : 'Not met'}</Txt>
                    </View>
                  );
                })}
              </View>
            )}
          </YearGrid>
        </Card>
      ) : null}
    </Screen>
  );
}
