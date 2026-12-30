import { useEffect, type ReactNode } from 'react';
import { Keyboard, Platform, type KeyboardEvent } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, useTheme } from '../theme';

/** A bar over the bottom of a full-height screen, above the home indicator and the keyboard. Never moves the content. */
export function FloatingBar({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useSharedValue(Keyboard.metrics()?.height ?? 0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const move = (height: number) => (e: KeyboardEvent) =>
      keyboard.set(withTiming(height || 0, { duration: e?.duration || 200 }));
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => move(e.endCoordinates.height)(e));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', move(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [keyboard]);

  const place = useAnimatedStyle(() => ({ bottom: Math.max(insets.bottom, keyboard.get()) + spacing.md }));
  return (
    <Animated.View style={[{ position: 'absolute', left: spacing.lg, right: spacing.lg }, place]}>
      <Animated.View
        entering={FadeInDown.duration(180)}
        exiting={FadeOutDown.duration(150)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingLeft: spacing.lg,
          minHeight: 52,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: t.card,
          borderWidth: 1,
          borderColor: t.separator,
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.18)',
        }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}
