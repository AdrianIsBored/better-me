import { View } from 'react-native';

import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { Button, Txt } from '@/core/ui/primitives';

import { addTemplate, startWorkout, type Routine } from './data';
import { TEMPLATES } from './exercises';
import { GYM_COLOR } from './GymCard';

/** Start from one of your routines, a starter template, or empty. */
export function StartOptions({
  ctx,
  routines,
  onStarted,
}: {
  ctx: ModuleContext;
  routines: Routine[];
  onStarted?: () => void;
}) {
  const start = (routineId?: number) => void startWorkout(ctx, routineId).then(() => onStarted?.());
  return (
    <View style={{ gap: spacing.sm }}>
      {routines.map((r) => (
        <Button key={r.id} title={`Start ${r.name}`} color={GYM_COLOR} onPress={() => start(r.id)} />
      ))}
      <Button title="Empty workout" kind="soft" color={GYM_COLOR} onPress={() => start()} />
      {routines.length === 0 ? (
        <>
          <Txt variant="caption">Or start from a template (saved to your routines):</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {TEMPLATES.map((t) => (
              <Button
                key={t.name}
                title={t.name}
                kind="soft"
                color={GYM_COLOR}
                onPress={() => void addTemplate(ctx, t.name).then((id) => start(id ?? undefined))}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}
