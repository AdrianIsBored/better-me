import { Stack, useLocalSearchParams } from 'expo-router';

import { useCore } from '@/core/CoreProvider';
import { Screen, Txt } from '@/core/ui/primitives';

/** One route serves every module screen: /m/<moduleId>/<screenKey>. Modules add screens without new route files. */
export default function ModuleScreenRoute() {
  const { module, screen } = useLocalSearchParams<{ module: string; screen: string }>();
  const core = useCore();
  const m = core.registry.get(module);
  const s = m?.screens?.[screen];
  if (!m || !s) return <Screen><Txt>Screen not found.</Txt></Screen>;
  const C = s.component;
  return (
    <>
      <Stack.Screen options={{ title: s.title }} />
      <C ctx={core.ctx(m.id)} />
    </>
  );
}
