import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { Chip } from '@/core/ui/Chip';
import { Card, IconButton, Screen, Txt } from '@/core/ui/primitives';

import { gymWeekdays, setGymWeekdays } from './data';
import { GYM_COLOR } from './GymCard';
import { WEEK } from './logic';

/** The weekdays you plan to go. */
export function DaysScreen({ ctx }: { ctx: ModuleContext }) {
  'use no memo'; // The compiler would keep the days as they were when the sheet opened.
  useRefreshKey();
  const days = gymWeekdays(ctx);
  return (
    <Screen>
      <Stack.Screen
        options={{ headerLeft: () => <IconButton icon="xmark" accessibilityLabel="Close" onPress={() => router.back()} /> }}
      />
      <Card>
        <Txt variant="headline">Which days do you go?</Txt>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {WEEK.map(({ day, name }) => (
            <Chip
              key={day}
              label={name[0]}
              accessibilityLabel={name}
              fill
              color={GYM_COLOR}
              selected={days.includes(day)}
              onPress={() => void setGymWeekdays(ctx, days.includes(day) ? days.filter((d) => d !== day) : [...days, day])}
            />
          ))}
        </View>
        <Txt variant="secondary">
          On these days a workout is one of your goals on Today, and you get a reminder if it is turned on in Settings.
        </Txt>
        <Txt variant="secondary">
          Going on another day, or skipping one? Use “Gym today” or “Not today” on the Gym page. That changes only that day.
        </Txt>
      </Card>
    </Screen>
  );
}
