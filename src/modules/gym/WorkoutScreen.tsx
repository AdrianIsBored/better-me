import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Screen, Txt } from '@/core/ui/primitives';

import {
  activeWorkout,
  addWorkoutExercise,
  deleteWorkout,
  finishWorkout,
  listRoutines,
  workoutDetail,
} from './data';
import { ExerciseCard } from './ExerciseCard';
import { GYM_COLOR } from './GymCard';
import { formatRest } from './logic';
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
            running={running}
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
