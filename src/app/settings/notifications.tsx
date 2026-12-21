import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking } from 'react-native';

import { useAsync, useCore } from '@/core/CoreProvider';
import { formatClock, toDateKey } from '@/core/time';
import { Button, Card, Group, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';

/** Shows what the central scheduler has handed to iOS — useful for checking reminders. */
export default function NotificationsDebug() {
  const core = useCore();
  const [tick, setTick] = useState(0);
  const data = useAsync(async () => {
    const perm = await Notifications.getPermissionsAsync();
    const rows = await core.db.getAllAsync<{ key: string; module_id: string; fire_at: number }>(
      'SELECT key, module_id, fire_at FROM scheduled_notifications ORDER BY fire_at',
      [],
    );
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    return { granted: perm.granted, rows, pendingCount: pending.length };
  }, [tick]);

  const replan = async () => {
    await core.scheduler.refresh();
    setTick((t) => t + 1);
  };

  const test = async () => {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Test 💧', body: 'Try the buttons (this test log is real).', categoryIdentifier: 'water_log', data: { __module: 'water' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
    });
    Alert.alert('Scheduled', 'Lock your phone — a test notification arrives in 5 seconds.');
  };

  const r = core.scheduler.lastResult;
  const today = toDateKey(new Date());
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Scheduled reminders' }} />
      <Card>
        <Txt variant="headline">{data?.granted ? 'Notifications allowed ✓' : 'Notifications are off'}</Txt>
        {!data?.granted ? <Button title="Open iOS Settings" onPress={() => void Linking.openSettings()} /> : null}
        <Txt variant="secondary">
          {data ? `${data.pendingCount} pending in iOS (limit 64).` : ''}
          {r ? ` Last plan: ${r.planned} kept from ${r.candidates} requested, +${r.added} / −${r.cancelled}.` : ''}
        </Txt>
        {r?.errors.length ? <Txt variant="caption">Errors: {r.errors.join('; ')}</Txt> : null}
        <Button title="Re-plan now" kind="soft" onPress={replan} />
        <Button title="Send a test notification" kind="plain" onPress={test} />
      </Card>
      <SectionTitle>Upcoming</SectionTitle>
      <Group>
        {(data?.rows ?? []).map((row, i, all) => {
          const d = new Date(row.fire_at);
          const dk = toDateKey(d);
          const when = dk === today ? formatClock(d) : `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${formatClock(d)}`;
          return <Row key={row.key} title={when} subtitle={row.key} value={row.module_id} last={i === all.length - 1} />;
        })}
      </Group>
    </Screen>
  );
}
