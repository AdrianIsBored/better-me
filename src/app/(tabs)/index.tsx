import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useAsync, useCore, useRefreshKey } from '@/core/CoreProvider';
import { dayPhase } from '@/core/schedule/dayPhase';
import { spacing, useTheme } from '@/core/theme';
import { formatClock, fromDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Icon, Screen, Txt } from '@/core/ui/primitives';
import { useToday } from '@/core/ui/useToday';

/** After a tap the next button lands under the same finger, so ignore a quick second one. */
const SETTLE_MS = 800;

/** Today: dials to log with, then a card per other module. What is used daily is on the card, the rest opens in place. */
export default function TodayScreen() {
  const core = useCore();
  const refreshKey = useRefreshKey();
  const today = useToday();
  const tick = useMinutes(5);
  const { width } = useWindowDimensions();
  const settling = useRef(false);
  const once = (act: () => void) => {
    if (settling.current) return;
    settling.current = true;
    setTimeout(() => (settling.current = false), SETTLE_MS);
    act();
  };
  const [openId, setOpenId] = useState<string | null>(null);

  const data = useAsync(async () => {
    const day = await core.schedule.getDayInfo(today);
    const phase = dayPhase(day.window, new Date());
    const summaries = await core.recordToday();
    const streak = await core.overallStreak(today);
    return { day, phase, summaries, streak: streak.current };
  }, [today, refreshKey, tick]);

  const date = fromDateKey(today).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  if (!data) return <Screen title="Today" eyebrow={date}>{null}</Screen>;

  const { day, phase, summaries, streak } = data;
  const met = summaries.filter((s) => s.summary.target > 0 && s.summary.value >= s.summary.target).length;
  const allMet = summaries.length > 0 && met === summaries.length;
  const wake = !day.awakeTapped && phase !== 'evening';
  // Always in the same places, whatever the time of day: these are reached for without looking.
  const enabled = core.registry.enabledModules();
  const cards = enabled.filter((m) => m.TodayCard);
  const dials = enabled.filter((m) => m.TodayDial);
  const dialSize = Math.min(200, Math.floor((width - 4 * spacing.lg - (dials.length > 1 ? spacing.md : 0)) / Math.min(2, dials.length || 1)));
  const details = dials.find((m) => m.id === openId);
  const Details = details?.TodayDetails;
  const refresh = refreshKey + tick;
  const toggle = (id: string) => setOpenId((now) => (now === id ? null : id));

  return (
    <Screen title="Today" eyebrow={date}>
      {wake && phase === 'morning' ? (
        <Card>
          <View>
            <Txt variant="headline">Good morning</Txt>
            <Txt variant="caption">Reminders start from when you get up.</Txt>
          </View>
          <Button title="I'm up" icon="sunrise.fill" onPress={() => once(() => void core.schedule.markAwake())} />
        </Card>
      ) : null}

      {dials.length || summaries.length ? (
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: spacing.md }}>
            {dials.map(({ id, TodayDial }) =>
              TodayDial ? (
                // Keyed by day: an amount left on a dial overnight belongs to yesterday.
                <TodayDial
                  key={`${id}:${today}`}
                  ctx={core.ctx(id)}
                  dateKey={today}
                  refreshKey={refresh}
                  size={dialSize}
                  open={openId === id}
                  onToggle={() => toggle(id)}
                />
              ) : null,
            )}
          </View>
          {details && Details ? <Details key={details.id} ctx={core.ctx(details.id)} dateKey={today} refreshKey={refresh} /> : null}
          {summaries.length ? (
            <DaysLink text={`${allMet ? 'Perfect day 🎉' : `${met} of ${summaries.length} goals done`}${streak ? ` · 🔥 ${streak}-day streak` : ''}`} />
          ) : null}
        </Card>
      ) : null}

      {cards.map(({ id, TodayCard }) =>
        TodayCard ? (
          <TodayCard key={id} ctx={core.ctx(id)} dateKey={today} refreshKey={refresh} open={openId === id} onToggle={() => toggle(id)} />
        ) : null,
      )}

      {cards.length === 0 && dials.length === 0 ? (
        <Txt variant="secondary" style={{ textAlign: 'center', marginTop: spacing.xl }}>
          Nothing here yet. Turn modules on in Settings.
        </Txt>
      ) : null}

      {day.awakeTapped ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <Txt variant="caption">Up since {formatClock(day.window.start)}</Txt>
          <Button
            title="Undo"
            accessibilityLabel="Undo I'm up"
            kind="plain"
            onPress={() => once(() => void core.schedule.clearAwake(today))}
          />
        </View>
      ) : wake && phase === 'day' ? (
        <Button title="Just got up? Tap “I'm up”" kind="plain" onPress={() => void core.schedule.markAwake()} />
      ) : null}
    </Screen>
  );
}

function DaysLink({ text }: { text: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text}. See your year`}
      onPress={() => {
        haptics.tick();
        router.push('/days' as Href);
      }}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        marginBottom: -spacing.sm,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Txt variant="secondary" style={{ flexShrink: 1 }}>{text}</Txt>
      <Icon name="chevron.right" size={12} color={t.textTertiary} />
    </Pressable>
  );
}

/** Changes every few minutes, so the order and suggestion keep up with the clock while the app stays open. */
function useMinutes(every: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setN((v) => v + 1), every * 60_000);
    return () => clearInterval(timer);
  }, [every]);
  return n;
}
