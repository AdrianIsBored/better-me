import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Icon, Screen, Txt } from '@/core/ui/primitives';
import { RulerWheel } from '@/core/ui/wheels';

import {
  activeWorkout,
  addSet,
  addWorkoutExercise,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  listRoutines,
  removeWorkoutExercise,
  updateSet,
  workoutDetail,
  type WorkoutExercise,
} from './data';
import { GYM_COLOR } from './GymCard';
import { formatRest, formatSet, wheelStep, type SetValue } from './logic';
import { ExercisePicker, shortDate } from './parts';
import { StartOptions } from './StartOptions';

/** The unfinished workout, or a past one when opened with `id`. */
export function WorkoutScreen({ ctx }: { ctx: ModuleContext }) {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const refresh = useRefreshKey();
  const [open, setOpen] = useState<number>();
  const [picking, setPicking] = useState(false);
  const [restEnd, setRestEnd] = useState<number>();

  const data = useAsync(async () => {
    const workoutId = id ? Number(id) : (await activeWorkout(ctx))?.id;
    return {
      workout: workoutId ? await workoutDetail(ctx, workoutId) : null,
      routines: await listRoutines(ctx),
    };
  }, [refresh, id]);

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  const { workout } = data;
  if (!workout) {
    return (
      <Screen>
        <StartOptions ctx={ctx} routines={data.routines} />
      </Screen>
    );
  }

  const running = workout.finished_at === null;
  const openId = open ?? (running ? workout.exercises[0]?.id : undefined);
  const rest = ctx.settings.get('restSeconds') as number;

  const empty = workout.exercises.every((e) => e.sets.length === 0);

  const discard = () =>
    Alert.alert(running ? 'Discard workout?' : 'Delete workout?', empty ? 'Nothing has been logged in it.' : 'Its sets will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: running ? 'Discard' : 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          void deleteWorkout(ctx, workout.id);
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Txt variant="title">{workout.name}</Txt>
        <Txt variant="caption">{shortDate(fromDateKey(workout.date))}</Txt>

        {workout.exercises.map((e) => (
          <ExerciseCard
            key={e.id}
            ctx={ctx}
            exercise={e}
            open={openId === e.id}
            onToggle={() => setOpen(openId === e.id ? -1 : e.id)}
            onLogged={() => {
              setOpen(e.id);
              if (running && rest > 0) setRestEnd(Date.now() + rest * 1000);
            }}
          />
        ))}

        {picking ? (
          <ExercisePicker
            ctx={ctx}
            onPick={(exerciseId) => {
              setPicking(false);
              void addWorkoutExercise(ctx, workout.id, exerciseId).then(setOpen);
            }}
          />
        ) : null}
        <Button
          title={picking ? 'Cancel' : 'Add exercise'}
          kind="soft"
          color={GYM_COLOR}
          onPress={() => setPicking(!picking)}
        />
        {running && !empty ? (
          <Button
            title="Finish workout"
            icon="checkmark"
            color={GYM_COLOR}
            onPress={() => {
              haptics.success();
              setRestEnd(undefined);
              router.back();
              void finishWorkout(ctx, workout.id);
            }}
          />
        ) : null}
        <Button title={running ? 'Discard workout' : 'Delete workout'} kind={empty ? 'danger' : 'plain'} color={t.danger} onPress={discard} />
      </Screen>
      {restEnd ? (
        <View style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: insets.bottom + spacing.md }}>
          <RestTimer key={restEnd} end={restEnd} onDone={() => setRestEnd(undefined)} />
        </View>
      ) : null}
    </View>
  );
}

function RestTimer({ end, onDone }: { end: number; onDone: () => void }) {
  const t = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left === 0) haptics.success();
  }, [left]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Rest timer, ${left} seconds left. Tap to dismiss.`}
      onPress={onDone}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: t.card,
        borderColor: GYM_COLOR,
        borderWidth: 1,
        borderRadius: radius.md,
        padding: spacing.lg,
      }}>
      <Txt variant="headline">{left ? `Rest ${formatRest(left)}` : 'Rest over'}</Txt>
      <Txt variant="caption">Tap to dismiss</Txt>
    </Pressable>
  );
}

function ExerciseCard({
  ctx,
  exercise,
  open,
  onToggle,
  onLogged,
}: {
  ctx: ModuleContext;
  exercise: WorkoutExercise;
  open: boolean;
  onToggle: () => void;
  onLogged: () => void;
}) {
  const t = useTheme();
  const { bodyweight, sets, last } = exercise;
  const step = ctx.settings.get('weightStep') as number;
  const previous = sets[sets.length - 1];
  const prefill: SetValue = previous ?? last?.sets[0] ?? { weight: bodyweight ? 0 : 20, reps: 10 };
  /** What the wheels were moved to; until then they follow the prefill. */
  const [draft, setDraft] = useState<SetValue>();
  const [editing, setEditing] = useState<number>();
  const value = draft ?? { weight: prefill.weight, reps: prefill.reps };
  // Taken from the value the wheel opened on, so it doesn't change while the wheel is moving.
  const weightStep = wheelStep(sets.find((s) => s.id === editing)?.weight ?? prefill.weight, step);

  const show = (set: SetValue, setId?: number) => {
    setEditing(setId);
    setDraft({ weight: set.weight, reps: set.reps });
  };
  const reset = () => {
    setEditing(undefined);
    setDraft(undefined);
  };
  const log = (set: SetValue) => {
    haptics.success();
    onLogged();
    void addSet(ctx, exercise.id, { weight: set.weight, reps: set.reps }).then(reset);
  };

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Txt variant="headline">{exercise.name}</Txt>
          <Txt variant="caption">
            {last
              ? `Last time: ${last.sets.map((s) => formatSet(s, bodyweight)).join(', ')}`
              : 'No earlier sets'}
          </Txt>
        </View>
        <Txt variant="secondary">{sets.length === 1 ? '1 set' : `${sets.length} sets`}</Txt>
        <Icon name={open ? 'chevron.up' : 'chevron.down'} size={13} color={t.textTertiary} />
      </Pressable>

      {sets.map((s, i) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={`Edit set ${i + 1}: ${formatSet(s, bodyweight)}${s.best ? ', personal best' : ''}`}
          onPress={() => {
            if (!open) onToggle();
            show(s, s.id);
          }}
          style={{
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingHorizontal: spacing.sm,
            borderRadius: radius.sm,
            backgroundColor: editing === s.id ? t.track : 'transparent',
          }}>
          <Txt variant="secondary">{i + 1}</Txt>
          <Txt style={{ flex: 1, fontVariant: ['tabular-nums'] }}>{formatSet(s, bodyweight)}</Txt>
          {s.best ? <Txt variant="caption">Best</Txt> : null}
        </Pressable>
      ))}

      {open ? (
        <>
          <RulerWheel
            label={bodyweight ? 'Added kg' : 'Weight'}
            accessibilityLabel={bodyweight ? 'Added weight' : 'Weight'}
            value={value.weight}
            onChange={(weight) => setDraft({ ...value, weight })}
            min={0}
            max={500}
            step={weightStep}
            color={GYM_COLOR}
            formatValue={(v) => `${v} kg`}
          />
          <RulerWheel
            label="Reps"
            accessibilityLabel="Reps"
            value={value.reps}
            onChange={(reps) => setDraft({ ...value, reps })}
            min={1}
            max={100}
            step={1}
            color={GYM_COLOR}
          />
          {editing !== undefined ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                title="Save"
                color={GYM_COLOR}
                style={{ flex: 1 }}
                onPress={() => {
                  haptics.success();
                  void updateSet(ctx, editing, value).then(reset);
                }}
              />
              <Button title="Delete" kind="danger" onPress={() => void deleteSet(ctx, editing).then(reset)} />
              <Button title="Cancel" kind="plain" color={GYM_COLOR} onPress={reset} />
            </View>
          ) : (
            <>
              <Button title={`Log ${formatSet(value, bodyweight)}`} color={GYM_COLOR} onPress={() => log(value)} />
              {previous ? (
                <Button
                  title={`Repeat ${formatSet(previous, bodyweight)}`}
                  icon="arrow.clockwise"
                  kind="soft"
                  color={GYM_COLOR}
                  onPress={() => log(previous)}
                />
              ) : (
                <Button
                  title="Remove exercise"
                  kind="plain"
                  color={t.textSecondary}
                  onPress={() => void removeWorkoutExercise(ctx, exercise.id)}
                />
              )}
            </>
          )}
        </>
      ) : null}
    </Card>
  );
}
