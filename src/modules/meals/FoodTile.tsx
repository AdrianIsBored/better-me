import { Pressable, View } from 'react-native';

import { radius, spacing, useTheme } from '@/core/theme';
import { fillFor } from '@/core/ui/contrast';
import { haptics } from '@/core/ui/haptics';
import { Txt } from '@/core/ui/primitives';

import { MEALS_COLOR } from './colors';

/** One icon in the food menu. Tapping it again adds one more. */
export function FoodTile({
  icon,
  name,
  note,
  amount,
  width,
  spoken,
  onPress,
}: {
  icon: string;
  name: string;
  note?: string;
  /** Shown as a badge once picked. */
  amount?: string;
  width: number;
  spoken?: string;
  onPress: () => void;
}) {
  const t = useTheme();
  const picked = amount !== undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? [name, note].filter(Boolean).join(', ')}
      accessibilityValue={picked ? { text: `${amount} picked` } : undefined}
      accessibilityState={{ selected: picked }}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      style={({ pressed }) => ({
        width,
        minHeight: 104,
        alignItems: 'center',
        paddingHorizontal: spacing.xs,
        paddingVertical: spacing.sm,
        gap: 2,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        borderWidth: 2,
        borderColor: picked ? MEALS_COLOR : 'transparent',
        backgroundColor: t.card,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}>
      <Txt maxScale={1.2} style={{ fontSize: 32, lineHeight: 40 }}>{icon}</Txt>
      <Txt numberOfLines={2} maxScale={1.2} style={{ fontSize: 13, fontWeight: '500', textAlign: 'center' }}>{name}</Txt>
      {note ? <Txt variant="caption" numberOfLines={1} maxScale={1.2} style={{ fontSize: 12 }}>{note}</Txt> : null}
      {picked ? (
        <View
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            borderRadius: radius.pill,
            paddingHorizontal: 7,
            paddingVertical: 2,
            backgroundColor: fillFor(MEALS_COLOR),
          }}>
          <Txt maxScale={1.1} style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>{amount}</Txt>
        </View>
      ) : null}
    </Pressable>
  );
}
