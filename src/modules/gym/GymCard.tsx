import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Txt } from '@/core/ui/primitives';
import { TodayRow } from '@/core/ui/TodayRow';

import { activeWorkout, finishedOn, setGymDay, startWorkout, weekSessions, workoutDetail } from './data';
import { count, sessionsText, TRAINING } from './logic';
import { openScreen } from './parts';
import { suggestedWorkouts } from './today';

export const GYM_COLOR = '#7C6CE0';

export function GymCard({ ctx, dateKey, refreshKey, open, onToggle }: TodayCardProps) {
  const t = useTheme();
  /** The suggestion that was tapped; until then the first one. */
  const [picked, setPicked] = useState<string>();
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    const active = await activeWorkout(ctx);
    const done = await finishedOn(ctx, dateKey);
    const shown = active ?? done;
    return {
      training: day.dayTypes.includes(TRAINING),
      active,
      done,
      exercises: shown ? ((await workoutDetail(ctx, shown.id))?.exercises ?? []) : [],
      week: await weekSessions(ctx, dateKey),
      goal: ctx.settings.get('weeklyGoal') as number,
      suggested: await suggestedWorkouts(ctx),
    };
  }, [dateKey, refreshKey]);

  const row = { icon: 'dumbbell.fill', color: GYM_COLOR, title: 'Gym', open, onToggle } as const;
  if (!data) return <TodayRow {...row} status="Loading…" />;
  const { training, active, done, exercises, week, goal, suggested } = data;
  const pick = suggested.find((w) => w.name === picked) ?? suggested[0];

  const start = (from?: number | string) => void startWorkout(ctx, from).then(() => openScreen('workout'));
  const gymToday = (on: boolean) => {
    haptics.success();
    void setGymDay(ctx, dateKey, on);
  };

  const sets = exercises.reduce((n, e) => n + e.sets.length, 0);
  const workout = (name: string, button: string, onPress: () => void, primary: boolean) => (
    <Offer
      title={name}
      detail={sets ? `${count(exercises.length, 'exercise')} · ${count(sets, 'set')}` : undefined}
      button={button}
      primary={primary}
      onPress={onPress}
    />
  );

  return (
    <TodayRow
      {...row}
      icon={done && !active ? 'checkmark.circle.fill' : row.icon}
      status={`${active ? 'Workout in progress' : done ? 'Workout done' : training ? 'Gym day' : 'Not a gym day'} · ${sessionsText(week.length, goal)}`}
      always={
        active ? (
          workout(active.name, 'Continue', () => openScreen('workout'), true)
        ) : done ? (
          workout(done.name, 'View', () => openScreen('workout', { id: String(done.id) }), false)
        ) : pick ? (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {suggested.map((w) => {
                const on = w === pick;
                return (
                  <Pressable
                    key={w.from}
                    accessibilityRole="button"
                    accessibilityLabel={`Suggested workout: ${w.name}`}
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      haptics.tick();
                      setPicked(w.name);
                    }}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: spacing.xs,
                      borderRadius: radius.md,
                      backgroundColor: t.track,
                      borderWidth: 2,
                      borderColor: on ? GYM_COLOR : t.track,
                    }}>
                    <Txt numberOfLines={1} fit maxScale={1.3} style={{ fontSize: 15, fontWeight: '600' }}>{w.name}</Txt>
                  </Pressable>
                );
              })}
            </View>
            <Offer
              title={pick.last ? `Last done ${shortDay(pick.last)}` : 'Not done yet'}
              detail={pick.exercises.join(', ')}
              button="Start"
              label={`Start ${pick.name}`}
              primary={training}
              onPress={() => start(pick.from)}
            />
          </>
        ) : null
      }>
      {!active && !done ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            title={training ? 'Not today' : 'Make it a gym day'}
            kind="soft"
            color={GYM_COLOR}
            style={{ flex: 1, minHeight: 44, paddingHorizontal: spacing.xs }}
            onPress={() => gymToday(!training)}
          />
          <Button
            title="Empty workout"
            kind="soft"
            color={GYM_COLOR}
            style={{ flex: 1, minHeight: 44, paddingHorizontal: spacing.xs }}
            onPress={() => start()}
          />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button title="Routines" icon="list.bullet" kind="plain" color={GYM_COLOR} style={{ flex: 1, minHeight: 44 }} onPress={() => openScreen('exercises')} />
        <Button title="History" accessibilityLabel="Gym history" icon="calendar" kind="plain" color={GYM_COLOR} style={{ flex: 1, minHeight: 44 }} onPress={() => openScreen('history')} />
      </View>
    </TodayRow>
  );
}

const shortDay = (date: string) => fromDateKey(date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

/** A workout with the button to go to it. */
function Offer({
  title,
  detail,
  button,
  label,
  primary,
  onPress,
}: {
  title: string;
  detail?: string;
  button: string;
  label?: string;
  primary: boolean;
  onPress: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="secondary">{title}</Txt>
        {detail ? <Txt variant="caption">{detail}</Txt> : null}
      </View>
      <Button
        title={button}
        accessibilityLabel={label ?? `${button} ${title}`}
        kind={primary ? 'primary' : 'soft'}
        color={GYM_COLOR}
        maxScale={1.3}
        style={{ minHeight: 48, minWidth: 92, paddingVertical: spacing.sm }}
        onPress={onPress}
      />
    </View>
  );
}
