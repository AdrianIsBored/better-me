import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import { CoreProvider, useCore } from '@/core/CoreProvider';
import { useTheme } from '@/core/theme';
import { Txt } from '@/core/ui/primitives';

SplashScreen.preventAutoHideAsync();

function Boot({ error }: { error?: Error }) {
  const t = useTheme();
  useEffect(() => {
    if (error) void SplashScreen.hideAsync();
  }, [error]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.background, padding: 24, gap: 12 }}>
      {error ? (
        <>
          <Txt variant="headline">Something went wrong starting the app</Txt>
          <Txt variant="secondary">{error.message}</Txt>
        </>
      ) : (
        <ActivityIndicator />
      )}
    </View>
  );
}

function Ready() {
  const core = useCore();
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: false,
        headerBackButtonDisplayMode: 'minimal',
        // iOS 26 goes back on a swipe anywhere, which would fight the ruler wheels. Swiping from the edge still works.
        fullScreenGestureEnabled: false,
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="m/[module]/[screen]"
        options={({ route }) => {
          const p = (route.params ?? {}) as { module?: string; screen?: string };
          return core.registry.get(p.module ?? '')?.screens?.[p.screen ?? '']?.sheet ? { presentation: 'modal' } : {};
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <CoreProvider fallback={(error) => <Boot error={error} />}>
        <Ready />
      </CoreProvider>
    </ThemeProvider>
  );
}
