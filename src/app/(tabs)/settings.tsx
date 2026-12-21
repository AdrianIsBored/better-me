import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCore, useRefreshKey } from '@/core/CoreProvider';
import { useTheme } from '@/core/theme';
import { Group, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { SettingsForm } from '@/core/ui/SettingsForm';
import { isExpoGo } from '@/core/widgetSync';

export default function SettingsScreen() {
  const core = useCore();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  useRefreshKey(['module:toggled']);
  const mods = core.registry.modules;

  return (
    <Screen>
      <View style={{ paddingTop: insets.top }}>
        <Txt variant="big">Settings</Txt>
      </View>

      <SectionTitle>You & your day</SectionTitle>
      <SettingsForm namespace="core" />

      <SectionTitle>Modules</SectionTitle>
      <Group>
        {mods.map((m, i) => (
          <Row
            key={m.id}
            title={m.name}
            subtitle={m.description}
            icon={m.icon}
            iconColor={m.color}
            last={i === mods.length - 1}
            onPress={() => router.push({ pathname: '/settings/module/[id]', params: { id: m.id } })}
            right={
              <Switch
                value={core.registry.isEnabled(m.id)}
                onValueChange={(v) => void core.registry.setEnabled(m.id, v)}
                trackColor={{ true: t.accent }}
              />
            }
          />
        ))}
      </Group>
      <Txt variant="caption" style={{ marginLeft: 4 }}>Tap a module for its settings. Switching one off keeps its data.</Txt>

      <SectionTitle>Data & notifications</SectionTitle>
      <Group>
        <Row title="Backup & restore" icon="externaldrive.fill" iconColor="#6B7280" onPress={() => router.push('/settings/backup')} />
        <Row title="Scheduled reminders" icon="bell.badge.fill" iconColor="#E8833A" onPress={() => router.push('/settings/notifications')} last />
      </Group>

      <SectionTitle>About</SectionTitle>
      <Group>
        <Row title="Version" value={`${Constants.expoConfig?.version ?? '?'} (${String(Constants.expoConfig?.extra?.variant ?? 'dev')})`} />
        <Row title="Widget diagnostics" value={isExpoGo ? 'Not in Expo Go' : undefined} onPress={() => router.push('/settings/widget')} last />
      </Group>
    </Screen>
  );
}
