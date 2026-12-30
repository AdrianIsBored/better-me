import { View } from 'react-native';

import { useAsync } from '@/core/CoreProvider';
import type { TodayCardProps } from '@/core/module';
import { spacing } from '@/core/theme';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, HistoryButton, Icon, Txt } from '@/core/ui/primitives';

import { activeWorkout, finishedOn, setGymDay } from './data';
import { TRAINING } from './logic';
import { openScreen } from './parts';

export const GYM_COLOR = '#7C6CE0';

export function GymCard({ ctx, dateKey, refreshKey }: TodayCardProps) {
  const data = useAsync(async () => {
    const day = await ctx.schedule.getDayInfo(dateKey);
    return {
      training: day.dayTypes.includes(TRAINING),
      active: await activeWorkout(ctx),
      done: await finishedOn(ctx, dateKey),
    };
  }, [dateKey, refreshKey]);

  if (!data) return <Card><Txt variant="secondary">Loading…</Txt></Card>;
  const { training, active, done } = data;
  const status = active ? 'Workout in progress' : done ? 'Workout done' : training ? 'Gym day' : 'Not a gym day';

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Icon name={done && !active ? 'checkmark.circle.fill' : 'dumbbell.fill'} size={20} color={GYM_COLOR} />
        <View style={{ flex: 1 }}>
          <Txt variant="headline">Gym</Txt>
          <Txt variant="caption">{status}</Txt>
        </View>
        <HistoryButton of="Gym" onPress={() => openScreen('history')} />
      </View>
      {active ? (
        <Button title="Continue" color={GYM_COLOR} onPress={() => openScreen('workout')} />
      ) : done ? (
        <Button title="View workout" kind="soft" color={GYM_COLOR} onPress={() => openScreen('workout', { id: String(done.id) })} />
      ) : training ? (
        <Button title="Start" color={GYM_COLOR} onPress={() => openScreen('workout')} />
      ) : (
        <Button
          title="Gym today"
          kind="soft"
          color={GYM_COLOR}
          onPress={() => {
            haptics.success();
            void setGymDay(ctx, dateKey, true);
          }}
        />
      )}
    </Card>
  );
}
