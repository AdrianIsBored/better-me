import { router, Stack, useLocalSearchParams } from 'expo-router';

import { useCore } from '@/core/CoreProvider';
import { Group, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { SettingsForm } from '@/core/ui/SettingsForm';

/** Auto-generated settings screen for any module. */
export default function ModuleSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const core = useCore();
  const m = core.registry.get(id);
  if (!m) return <Screen><Txt>Unknown module.</Txt></Screen>;
  const screens = Object.entries(m.screens ?? {}).filter(([, s]) => !s.unlisted);
  return (
    <Screen>
      <Stack.Screen options={{ title: m.name }} />
      <Txt variant="secondary">{m.description}</Txt>
      <SettingsForm namespace={m.id} />
      {screens.length ? (
        <>
          <SectionTitle>More</SectionTitle>
          <Group>
            {screens.map(([key, s], i) => (
              <Row
                key={key}
                title={s.title}
                last={i === screens.length - 1}
                onPress={() => router.push({ pathname: '/m/[module]/[screen]', params: { module: m.id, screen: key } })}
              />
            ))}
          </Group>
        </>
      ) : null}
    </Screen>
  );
}
