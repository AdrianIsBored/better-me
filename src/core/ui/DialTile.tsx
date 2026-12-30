import { useRef } from 'react';
import { Pressable, View } from 'react-native';

import { spacing, useTheme } from '../theme';
import { textIn } from './contrast';
import { haptics } from './haptics';
import { Button, Icon, IconButton, Txt } from './primitives';
import { dialCentre, DialWheel, type DialWheelProps } from './wheels';

/** Log and Clear give way to the quick button in the same place, so a double tap must not press that too. */
const SETTLE_MS = 600;

/**
 * A module's dial on Today: turn it, then press Log. The name above opens the details.
 * With nothing dialled in, the button below is the quick one.
 */
export function DialTile({
  title,
  status,
  statusColor,
  color,
  size,
  dial,
  amount,
  caption,
  spoken,
  log,
  quick,
  open,
  onToggle,
}: {
  title: string;
  status: string;
  statusColor?: string;
  color: string;
  size: number;
  dial: Pick<DialWheelProps, 'value' | 'onChange' | 'max' | 'step' | 'perTurn' | 'progress' | 'accessibilityLabel' | 'formatValue'>;
  /** The number in the middle, and the small line under it. */
  amount: string;
  caption: string;
  /** The middle read aloud, e.g. "250 ml of 1,850 ml today". */
  spoken: string;
  /** Set while something is dialled in but not logged. */
  log: { title: string; onLog: () => void; onClear: () => void } | null;
  quick: { title: string; accessibilityLabel: string; onPress: () => void };
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTheme();
  const settling = useRef(false);
  const once = (act: () => void) => {
    if (settling.current) return;
    settling.current = true;
    setTimeout(() => (settling.current = false), SETTLE_MS);
    act();
  };
  const button = { flex: 1, minHeight: 48, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm };

  return (
    <View style={{ width: size, alignItems: 'center', gap: spacing.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${status}`}
        accessibilityHint="Shows more options"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptics.tick();
          onToggle();
        }}
        style={({ pressed }) => ({ alignSelf: 'stretch', minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <Txt variant="headline" numberOfLines={1} maxScale={1.4}>{title}</Txt>
          <Icon name={open ? 'chevron.up' : 'chevron.down'} size={12} color={t.textTertiary} />
        </View>
        <Txt variant="caption" numberOfLines={1} fit maxScale={1.4} color={statusColor}>{status}</Txt>
      </Pressable>

      <DialWheel {...dial} size={size} color={color}>
        <View accessible accessibilityLabel={spoken} style={{ width: dialCentre(size), alignItems: 'center' }}>
          <Txt variant="title" numberOfLines={1} fit maxScale={1.1} color={log ? textIn(color, t) : undefined} style={{ fontVariant: ['tabular-nums'] }}>
            {amount}
          </Txt>
          <Txt variant="caption" numberOfLines={1} fit maxScale={1.1} style={{ fontSize: 12 }}>{caption}</Txt>
        </View>
      </DialWheel>

      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
        {log ? (
          <>
            <Button title={log.title} color={color} maxScale={1.2} style={button} onPress={() => once(log.onLog)} />
            <IconButton icon="xmark" accessibilityLabel="Clear the amount" onPress={() => once(log.onClear)} />
          </>
        ) : (
          <Button
            title={quick.title}
            accessibilityLabel={quick.accessibilityLabel}
            kind="soft"
            color={color}
            maxScale={1.2}
            style={button}
            onPress={() => {
              if (!settling.current) quick.onPress();
            }}
          />
        )}
      </View>
    </View>
  );
}
