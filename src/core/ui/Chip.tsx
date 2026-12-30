import { Pressable } from 'react-native';

import { radius, spacing, useTheme } from '../theme';
import { fillFor } from './contrast';
import { haptics } from './haptics';
import { Txt } from './primitives';

/** One choice out of several. */
export function Chip({
  label,
  selected,
  onPress,
  color,
  fill,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  color?: string;
  /** Share the row's width equally, e.g. for seven weekdays. */
  fill?: boolean;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      style={({ pressed }) => ({
        flex: fill ? 1 : undefined,
        minWidth: fill ? 0 : 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: fill ? 0 : spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        backgroundColor: selected ? fillFor(color ?? t.accent) : t.track,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Txt maxScale={fill ? 1.3 : undefined} style={{ fontSize: 14, fontWeight: '600', color: selected ? '#FFFFFF' : t.text }}>
        {label}
      </Txt>
    </Pressable>
  );
}
