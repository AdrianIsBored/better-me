import { View } from 'react-native';

import type { ModuleContext } from '@/core/module';
import { spacing } from '@/core/theme';
import { Button, Txt } from '@/core/ui/primitives';

import { startWorkout, type Routine } from './data';
import { TEMPLATES } from './exercises';
import { GYM_COLOR } from './GymCard';

/** Pick a routine of yours, a starter one, or nothing. Starting never saves a routine, so discarding leaves no trace. */
export function StartOptions({
  ctx,
  routines,
  onStarted,
}: {
  ctx: ModuleContext;
  routines: Routine[];
  onStarted?: () => void;
}) {
  const start = (from?: number | string) => void startWorkout(ctx, from).then(() => onStarted?.());
  const starters = TEMPLATES.filter((t) => !routines.some((r) => r.name === t.name));
  const options = [
    ...routines.map((r) => ({ key: `r${r.id}`, name: r.name, from: r.id })),
    ...starters.map((t) => ({ key: t.name, name: t.name, from: t.name })),
  ];
  return (
    <View style={{ gap: spacing.sm }}>
      <Txt variant="caption">Start a workout</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {options.map((o) => (
          <Button
            key={o.key}
            title={o.name}
            accessibilityLabel={`Start ${o.name}`}
            kind="soft"
            color={GYM_COLOR}
            style={{ flexGrow: 1, minWidth: '30%' }}
            onPress={() => start(o.from)}
          />
        ))}
      </View>
      <Button title="Empty workout" kind="plain" color={GYM_COLOR} onPress={() => start()} />
    </View>
  );
}
