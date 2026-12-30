import { router } from 'expo-router';
import type { SFSymbol } from 'sf-symbols-typescript';
import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { radius, spacing } from '@/core/theme';
import { toDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, HistoryButton, Icon, IconButton, Txt } from '@/core/ui/primitives';
import { CheckButton } from '@/core/ui/wheels';

import { allHabits, doneBetween, HABITS_COLOR, MODULE_ID, setChecked } from './data';
import { currentSlot, dueChecks, SLOT_LABEL, slotsOn, SLOTS, type DueCheck, type Habit } from './logic';

const open = (screen: 'manage' | 'history', edit?: number) =>
  router.push({
    pathname: '/m/[module]/[screen]',
    params: { module: MODULE_ID, screen, ...(edit ? { edit: String(edit) } : {}) },
  });

export function HabitsCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const data = useAsync(async () => {
    const habits = await allHabits(ctx);
    const checks = dueChecks(habits, dateKey, await doneBetween(ctx, dateKey, dateKey));
    const { window } = await ctx.schedule.getDayInfo(dateKey);
    const now = new Date();
    return { habits, checks, current: dateKey === toDateKey(now) ? currentSlot(window, now) : null };
  }, [dateKey, refreshKey]);

  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;
  const done = data.checks.filter((c) => c.done).length;

  const toggle = async (c: DueCheck) => {
    await setChecked(ctx, [{ habitId: c.habit.id, slot: c.slot }], dateKey, !c.done);
    if (!c.done && done + 1 === data.checks.length) haptics.success();
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name="checklist" size={20} color={HABITS_COLOR} />
        <View style={{ flex: 1 }}>
          <Txt variant="headline">Habits</Txt>
          {data.checks.length ? <Txt variant="caption">{`${done} of ${data.checks.length} done`}</Txt> : null}
        </View>
        <IconButton icon="slider.horizontal.3" accessibilityLabel="Edit habits" onPress={() => open('manage')} />
        <HistoryButton of="Habits" onPress={() => open('history')} />
      </View>
      {SLOTS.map((slot) => {
        const checks = data.checks.filter((c) => c.slot === slot);
        // Prescription items always say where they stand, on or off.
        const rx = data.habits.filter((h) => h.rx && !h.archived && slotsOn(h, dateKey).includes(slot));
        const resting = rx.filter((h) => !checks.some((c) => c.habit.id === h.id));
        if (!checks.length && !resting.length) return null;
        const current = data.current === slot;
        return (
          <View
            key={slot}
            style={{
              gap: spacing.xs,
              padding: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: current ? `${HABITS_COLOR}18` : 'transparent',
            }}>
            <Txt variant="caption" color={current ? HABITS_COLOR : undefined}>
              {current ? `${SLOT_LABEL[slot]} · now` : SLOT_LABEL[slot]}
            </Txt>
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
                  <Button title="Set up your nights" kind="soft" color={h.color} onPress={() => open('manage', h.id)} />
                )}
              </View>
            ))}
          </View>
        );
      })}
      {!data.checks.length ? <Txt variant="secondary">Nothing to check off today.</Txt> : null}
    </Card>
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
