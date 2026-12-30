import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { fromDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Icon, Txt } from '@/core/ui/primitives';
import { CheckButton, RulerWheel } from '@/core/ui/wheels';

import { removeWorkoutExercise, type WorkoutExercise } from './data';
import { GYM_COLOR } from './GymCard';
import { count, formatSet, formatSets, wheelStep, type SetValue } from './logic';
import { shortDate } from './parts';
import { useSetRows } from './useSetRows';

/**
 * One exercise of a workout. During a workout last time's sets are rows to tick off; tapping a row's text
 * opens the wheels to change it first. Without earlier sets the wheels are always there.
 */
export function ExerciseCard({
  ctx,
  exercise,
  running,
  open,
  onToggle,
  onLogged,
}: {
  ctx: ModuleContext;
  exercise: WorkoutExercise;
  running: boolean;
  open: boolean;
  onToggle: () => void;
  onLogged: () => void;
}) {
  const t = useTheme();
  const { bodyweight, last } = exercise;
  const step = ctx.settings.get('weightStep') as number;
  const { rows, logged, isDoubleTap, log, remove, change } = useSetRows(ctx, exercise, running && last ? last.sets : []);
  /** The row the wheels are open for; the one after the last row is a new set. */
  const [selected, setSelected] = useState<number>();
  /** What the wheels were moved to; until then they follow the prefill. */
  const [draft, setDraft] = useState<SetValue>();

  const target = selected ?? (running && !last ? rows.length : undefined);
  const row = target === undefined ? undefined : rows[target];
  const editing = row?.set;
  const previous = logged.at(-1);
  const prefill: SetValue = editing ?? row?.last ?? previous ?? last?.sets[0] ?? { weight: bodyweight ? 0 : 20, reps: 10 };
  const value = draft ?? { weight: prefill.weight, reps: prefill.reps };
  // Taken from the value the wheel opened on, so it doesn't change while the wheel is moving.
  const weightStep = wheelStep(prefill.weight, step);
  const toDo = rows.some((r) => !r.set);

  const select = (place?: number) => {
    setSelected(place);
    setDraft(undefined);
  };
  const add = (place: number, set: SetValue) => {
    log(place, set);
    if (selected === place || selected === undefined) select();
    onLogged();
  };
  const addFromButton = (place: number, set: SetValue) => {
    if (isDoubleTap('button')) return;
    haptics.success();
    add(place, set);
  };
  const removeSet = (id: number) => {
    remove(id);
    select();
  };
  const tick = (place: number, shown: SetValue) => {
    if (isDoubleTap(`row ${place}`)) return;
    const { set } = rows[place];
    if (!set) add(place, shown);
    else if (set.id > 0) removeSet(set.id);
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
            {!last
              ? 'No earlier sets'
              : open && running
                ? `Last time, ${shortDate(fromDateKey(last.date))}`
                : `Last: ${formatSets(last.sets, bodyweight)}`}
          </Txt>
          {running && !open && logged.length ? <Txt variant="caption">Today: {formatSets(logged, bodyweight)}</Txt> : null}
        </View>
        <Txt variant="secondary">
          {toDo ? `${logged.length} of ${count(rows.length, 'set')}` : count(logged.length, 'set')}
        </Txt>
        <Icon name={open ? 'chevron.up' : 'chevron.down'} size={13} color={t.textTertiary} />
      </Pressable>

      {open || !running ? (
        <View>
          {rows.map(({ last: before, set }, i) => {
            const active = open && target === i;
            const shown = set ?? (active ? value : before!);
            const text = formatSet(shown, bodyweight);
            const best = set && 'best' in set && set.best;
            return (
              <View
                key={i}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radius.sm,
                  backgroundColor: active ? t.track : 'transparent',
                }}>
                {running ? (
                  <CheckButton
                    checked={!!set}
                    color={GYM_COLOR}
                    accessibilityLabel={`Set ${i + 1}, ${text}`}
                    onPress={() => tick(i, shown)}
                  />
                ) : (
                  <Txt variant="secondary">{i + 1}</Txt>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Change set ${i + 1}, ${text}${best ? ', personal best' : ''}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    if (set && set.id < 0) return;
                    haptics.tick();
                    if (!open) onToggle();
                    select(open && selected === i ? undefined : i);
                  }}
                  style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <Txt color={set ? undefined : t.textSecondary} style={{ flex: 1, fontVariant: ['tabular-nums'] }}>{text}</Txt>
                  {best ? <Txt variant="caption">Best</Txt> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {open && target !== undefined ? (
        <>
          <RulerWheel
            label={bodyweight ? 'Added kg' : 'Weight'}
            accessibilityLabel={bodyweight ? 'Added weight' : 'Weight'}
            value={value.weight}
            onChange={(weight) => setDraft((d) => ({ ...(d ?? value), weight }))}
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
            onChange={(reps) => setDraft((d) => ({ ...(d ?? value), reps }))}
            min={1}
            max={100}
            step={1}
            color={GYM_COLOR}
          />
          {editing ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                title="Save"
                color={GYM_COLOR}
                style={{ flex: 1 }}
                onPress={() => {
                  haptics.success();
                  void change(editing.id, value).then(() => select());
                }}
              />
              <Button title="Delete" kind="danger" onPress={() => removeSet(editing.id)} />
            </View>
          ) : (
            <Button title={`Log ${formatSet(value, bodyweight)}`} color={GYM_COLOR} onPress={() => addFromButton(target, value)} />
          )}
          {selected !== undefined ? <Button title="Cancel" kind="plain" color={GYM_COLOR} onPress={() => select()} /> : null}
        </>
      ) : null}

      {open && selected === undefined ? (
        <>
          {previous && !toDo ? (
            <Button
              title={`Repeat ${formatSet(previous, bodyweight)}`}
              icon="arrow.clockwise"
              kind="soft"
              color={GYM_COLOR}
              onPress={() => addFromButton(rows.length, previous)}
            />
          ) : null}
          {target === undefined && !toDo ? (
            <Button title="Add another set" kind="plain" color={GYM_COLOR} onPress={() => select(rows.length)} />
          ) : null}
          {previous ? null : (
            <Button
              title="Remove exercise"
              kind="plain"
              color={t.textSecondary}
              onPress={() => void removeWorkoutExercise(ctx, exercise.id)}
            />
          )}
        </>
      ) : null}
    </Card>
  );
}
