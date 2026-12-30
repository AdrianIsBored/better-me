import { router } from 'expo-router';
import type { SFSymbol } from 'sf-symbols-typescript';
import { Pressable, View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { toDateKey } from '@/core/time';
import { softPair } from '@/core/ui/contrast';
import { haptics } from '@/core/ui/haptics';
import { Button, Icon, Txt } from '@/core/ui/primitives';
import { TodayRow } from '@/core/ui/TodayRow';
import { CheckButton } from '@/core/ui/wheels';

import { allHabits, doneBetween, HABITS_COLOR, MODULE_ID, setChecked } from './data';
import { currentSlot, dueChecks, SLOT_LABEL, slotsOn, SLOTS, statusText, type DueCheck, type Habit } from './logic';

const show = (screen: 'manage' | 'history', edit?: number) =>
  router.push({
    pathname: '/m/[module]/[screen]',
    params: { module: MODULE_ID, screen, ...(edit ? { edit: String(edit) } : {}) },
  });

export function HabitsCard({ ctx, dateKey, refreshKey, open, onToggle }: TodayCardProps) {
  const data = useAsync(async () => {
    const habits = await allHabits(ctx);
    const checks = dueChecks(habits, dateKey, await doneBetween(ctx, dateKey, dateKey));
    const { window } = await ctx.schedule.getDayInfo(dateKey);
    const now = new Date();
    return { habits, checks, current: dateKey === toDateKey(now) ? currentSlot(window, now) : null };
  }, [dateKey, refreshKey]);

  const row = { icon: 'checklist', color: HABITS_COLOR, title: 'Habits', open, onToggle } as const;
  if (!data) return <TodayRow {...row} />;
  const done = data.checks.filter((c) => c.done).length;

  const toggle = async (c: DueCheck) => {
    await setChecked(ctx, [{ habitId: c.habit.id, slot: c.slot }], dateKey, !c.done);
    if (!c.done && done + 1 === data.checks.length) haptics.success();
  };

  // What it is time for can be ticked without opening the card; opening it shows the rest of the day.
  const now = data.checks.filter((c) => c.slot === data.current);
  return (
    <TodayRow
      {...row}
      status={statusText(data.checks, data.current)}
      always={
        now.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {now.map((c) => (
              <HabitChip key={`${dateKey}:${c.slot}:${c.habit.id}`} check={c} onPress={() => void toggle(c)} />
            ))}
          </View>
        ) : null
      }>
      {SLOTS.map((slot) => {
        const checks = slot === data.current ? [] : data.checks.filter((c) => c.slot === slot);
        // Prescription items always say where they stand, on or off.
        const rx = data.habits.filter((h) => h.rx && !h.archived && slotsOn(h, dateKey).includes(slot));
        const resting = rx.filter((h) => !data.checks.some((c) => c.slot === slot && c.habit.id === h.id));
        if (!checks.length && !resting.length) return null;
        return (
          <View key={slot} style={{ gap: spacing.xs }}>
            <Txt variant="caption">{SLOT_LABEL[slot]}</Txt>
            {checks.map((c) => (
              <CheckButton
                key={c.habit.id}
                checked={c.done}
                color={c.habit.color}
                size={28}
                accessibilityLabel={`${c.habit.name}, ${slot}${c.habit.rx ? ', on night' : ''}`}
                onPress={() => void toggle(c)}>
                <Name habit={c.habit} note={c.habit.rx ? 'On night' : undefined} />
              </CheckButton>
            ))}
            {resting.map((h) => (
              <View key={h.id} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View accessible style={{ flex: 1, flexDirection: 'row' }}>
                  <Name habit={h} note={h.versions.length ? 'Off night' : undefined} />
                </View>
                {h.versions.length ? null : (
                  <Button title="Set up your nights" kind="soft" color={h.color} onPress={() => show('manage', h.id)} />
                )}
              </View>
            ))}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Edit" accessibilityLabel="Edit habits" icon="slider.horizontal.3" kind="plain" color={HABITS_COLOR} style={{ flexGrow: 1 }} onPress={() => show('manage')} />
        <Button title="History" accessibilityLabel="Habits history" icon="calendar" kind="plain" color={HABITS_COLOR} style={{ flexGrow: 1 }} onPress={() => show('history')} />
      </View>
    </TodayRow>
  );
}

/** Two to a row; the whole chip ticks it, and a second tap takes it back. */
function HabitChip({ check, onPress }: { check: DueCheck; onPress: () => void }) {
  const t = useTheme();
  const { habit, slot, done } = check;
  const tint = softPair(habit.color, t);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${habit.name}, ${slot}${habit.rx ? ', on night' : ''}`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexBasis: '45%',
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: done ? tint.background : t.track,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Icon name={done ? 'checkmark.circle.fill' : 'circle'} size={20} color={done ? habit.color : t.textTertiary} />
      <Txt numberOfLines={2} maxScale={1.4} style={{ flex: 1, fontSize: 15, fontWeight: '600' }} color={done ? tint.text : undefined}>
        {habit.name}
      </Txt>
    </Pressable>
  );
}

function Name({ habit, note }: { habit: Habit; note?: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Icon name={habit.icon as SFSymbol} size={17} color={habit.color} />
      <Txt numberOfLines={1} style={{ flexShrink: 1 }}>{habit.name}</Txt>
      {note ? <Txt variant="caption">{note}</Txt> : null}
    </View>
  );
}
