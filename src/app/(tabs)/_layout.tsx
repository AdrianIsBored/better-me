import { NativeTabs } from 'expo-router/native-tabs';

import { useCore, useRefreshKey } from '@/core/CoreProvider';

export default function TabsLayout() {
  const core = useCore();
  useRefreshKey(['module:toggled', 'backup:imported']);
  const hidden = (id: string) => !core.registry.isEnabled(id) || !core.registry.get(id)?.page;

  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="gym" hidden={hidden('gym')} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Gym</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'dumbbell', selected: 'dumbbell.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bible" hidden={hidden('bible')} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Bible</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
