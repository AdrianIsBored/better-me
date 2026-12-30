/** Small pieces shared by the Gym screens. */
import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { Button, Group, Row } from '@/core/ui/primitives';

import { addExercise, listExercises, MODULE_ID, type WorkoutSummary } from './data';
import { GYM_COLOR } from './GymCard';
import { count } from './logic';

let opened = { what: '', at: 0 };

/** Ignores a double tap, which would open the same screen twice. */
export function openScreen(screen: 'workout' | 'exercises' | 'history' | 'days', params: Record<string, string> = {}) {
  const what = screen + JSON.stringify(params);
  if (opened.what === what && Date.now() - opened.at < 800) return;
  opened = { what, at: Date.now() };
  router.push({ pathname: '/m/[module]/[screen]', params: { module: MODULE_ID, screen, ...params } });
}

export const shortDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export function WorkoutList({ workouts }: { workouts: WorkoutSummary[] }) {
  return (
    <Group>
      {workouts.map((w, i) => {
        const date = shortDate(fromDateKey(w.date));
        return (
          <Row
            key={w.id}
            title={w.name}
            subtitle={w.sets ? `${date} · ${count(w.exercises, 'exercise')} · ${count(w.sets, 'set')}` : date}
            last={i === workouts.length - 1}
            onPress={() => openScreen('workout', { id: String(w.id) })}
          />
        );
      })}
    </Group>
  );
}

export function Input(props: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      returnKeyType="done"
      placeholderTextColor={t.textTertiary}
      style={{ backgroundColor: t.track, color: t.text, borderRadius: radius.sm, padding: spacing.md, fontSize: 16 }}
      {...props}
    />
  );
}

/** Search the exercise list and tap one; a name that isn't listed can be added on the spot. */
export function ExercisePicker({ ctx, onPick }: { ctx: ModuleContext; onPick: (id: number) => void }) {
  const refresh = useRefreshKey();
  const all = useAsync(() => listExercises(ctx), [refresh]);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = (all ?? []).filter((e) => e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q));
  const exact = matches.some((e) => e.name.toLowerCase() === q);
  return (
    <View style={{ gap: spacing.sm }}>
      <Input accessibilityLabel="Search exercises" placeholder="Search exercises" value={query} onChangeText={setQuery} />
      {q && !exact ? (
        <Button
          title={`Add "${query.trim()}"`}
          kind="soft"
          color={GYM_COLOR}
          onPress={() => void addExercise(ctx, { name: query, muscle: 'Other', bodyweight: false }).then(onPick)}
        />
      ) : null}
      <Group>
        {matches.slice(0, q ? 20 : 60).map((e, i, list) => (
          <Row key={e.id} title={e.name} value={e.muscle} last={i === list.length - 1} onPress={() => onPick(e.id)} />
        ))}
      </Group>
    </View>
  );
}
