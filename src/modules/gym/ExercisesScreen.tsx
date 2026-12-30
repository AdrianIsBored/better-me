import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { Button, Card, Group, IconButton, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';

import {
  addExercise,
  addTemplate,
  addToRoutine,
  archiveExercise,
  createRoutine,
  deleteRoutine,
  listExercises,
  listRoutines,
  moveUpInRoutine,
  removeFromRoutine,
  renameRoutine,
  updateExercise,
  type Exercise,
  type Routine,
} from './data';
import { MUSCLES, TEMPLATES, type Muscle } from './exercises';
import { GYM_COLOR } from './GymCard';
import { ExercisePicker, Input } from './parts';

const confirm = (title: string, message: string, onYes: () => void) =>
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onYes },
  ]);

function RoutineCard({ ctx, routine }: { ctx: ModuleContext; routine: Routine }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(routine.name);
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Txt variant="headline">{routine.name}</Txt>
        <Txt variant="caption">{routine.exercises.map((e) => e.name).join(', ') || 'No exercises yet'}</Txt>
      </Pressable>
      {open ? (
        <>
          <Input
            accessibilityLabel="Routine name"
            value={name}
            onChangeText={setName}
            onEndEditing={() => void renameRoutine(ctx, routine.id, name)}
          />
          {routine.exercises.map((e, i) => (
            <View key={e.rowId} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Txt style={{ flex: 1 }}>{e.name}</Txt>
              {i > 0 ? (
                <IconButton icon="arrow.up" accessibilityLabel={`Move ${e.name} up`} onPress={() => void moveUpInRoutine(ctx, routine.id, e.rowId)} />
              ) : null}
              <IconButton icon="xmark" accessibilityLabel={`Remove ${e.name}`} onPress={() => void removeFromRoutine(ctx, e.rowId)} />
            </View>
          ))}
          <ExercisePicker ctx={ctx} onPick={(id) => void addToRoutine(ctx, routine.id, id)} />
          <Button
            title="Delete routine"
            kind="plain"
            color={t.danger}
            onPress={() =>
              confirm('Delete routine?', 'Logged workouts are kept.', () => void deleteRoutine(ctx, routine.id))
            }
          />
        </>
      ) : null}
    </Card>
  );
}

function ExerciseForm({ ctx, exercise, onDone }: { ctx: ModuleContext; exercise?: Exercise; onDone: () => void }) {
  const [name, setName] = useState(exercise?.name ?? '');
  const [muscle, setMuscle] = useState<Muscle>(exercise?.muscle ?? 'Other');
  const [bodyweight, setBodyweight] = useState(exercise?.bodyweight === 1);
  const save = async () => {
    const fields = { name, muscle, bodyweight };
    if (exercise) await updateExercise(ctx, exercise.id, fields);
    else await addExercise(ctx, fields);
    onDone();
  };
  return (
    <Card>
      <Input accessibilityLabel="Exercise name" placeholder="Exercise name" value={name} onChangeText={setName} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {MUSCLES.map((m) => (
          <Chip key={m} label={m} color={GYM_COLOR} selected={m === muscle} onPress={() => setMuscle(m)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Chip label="Bodyweight" color={GYM_COLOR} selected={bodyweight} onPress={() => setBodyweight(!bodyweight)} />
      </View>
      <Button title="Save" color={GYM_COLOR} disabled={!name.trim()} onPress={() => void save()} />
      {exercise ? (
        <Button
          title="Remove exercise"
          kind="danger"
          onPress={() =>
            confirm('Remove exercise?', 'It leaves your routines. Logged workouts are kept.', () => {
              void archiveExercise(ctx, exercise.id);
              onDone();
            })
          }
        />
      ) : null}
      <Button title="Cancel" kind="plain" color={GYM_COLOR} onPress={onDone} />
    </Card>
  );
}

/** Routines, then the exercise list. */
export function ExercisesScreen({ ctx }: { ctx: ModuleContext }) {
  const refresh = useRefreshKey();
  const data = useAsync(
    async () => ({ routines: await listRoutines(ctx), exercises: await listExercises(ctx) }),
    [refresh],
  );
  const [routineName, setRoutineName] = useState('');
  /** An exercise being edited, or 'new'. */
  const [editing, setEditing] = useState<Exercise | 'new'>();
  const [query, setQuery] = useState('');

  if (!data) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  const q = query.trim().toLowerCase();
  const matches = data.exercises.filter((e) => e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q));
  const unused = TEMPLATES.filter((t) => !data.routines.some((r) => r.name === t.name));

  return (
    <Screen>
      <SectionTitle>Routines</SectionTitle>
      {data.routines.map((r) => (
        <RoutineCard key={r.id} ctx={ctx} routine={r} />
      ))}
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Input accessibilityLabel="New routine name" placeholder="New routine name" value={routineName} onChangeText={setRoutineName} />
        </View>
        <Button
          title="Create"
          color={GYM_COLOR}
          disabled={!routineName.trim()}
          onPress={() => void createRoutine(ctx, routineName).then(() => setRoutineName(''))}
        />
      </View>
      {unused.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {unused.map((t) => (
            <Button key={t.name} title={`+ ${t.name}`} kind="soft" color={GYM_COLOR} onPress={() => void addTemplate(ctx, t.name)} />
          ))}
        </View>
      ) : null}

      <SectionTitle>Exercises</SectionTitle>
      {editing ? (
        <ExerciseForm
          key={editing === 'new' ? 'new' : editing.id}
          ctx={ctx}
          exercise={editing === 'new' ? undefined : editing}
          onDone={() => setEditing(undefined)}
        />
      ) : (
        <Button title="Add your own exercise" icon="plus" kind="soft" color={GYM_COLOR} onPress={() => setEditing('new')} />
      )}
      <Input accessibilityLabel="Search exercises" placeholder="Search" value={query} onChangeText={setQuery} />
      <Group>
        {matches.map((e, i) => (
          <Row
            key={e.id}
            title={e.name}
            value={e.muscle}
            last={i === matches.length - 1}
            onPress={() => setEditing(e)}
          />
        ))}
      </Group>
    </Screen>
  );
}
