import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { spacing, useTheme } from '../theme';
import { haptics } from './haptics';
import { Button, Card, Icon, Txt } from './primitives';

/**
 * A module's card on Today: icon, name, status, at most one quick button, and `always`, which can be used straight away.
 * Tapping the line opens `children` underneath (the dial, the checklist…). They unmount when it closes.
 */
export function TodayRow({
  icon,
  color,
  title,
  status,
  statusColor,
  quick,
  always,
  open,
  onToggle,
  children,
}: {
  icon: SFSymbol;
  color: string;
  title: string;
  status?: string;
  statusColor?: string;
  /** The one thing worth doing without opening the row. */
  quick?: { title: string; accessibilityLabel: string; onPress: () => void };
  /** Shown whether or not the row is open: what gets used every day. */
  always?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Card style={{ paddingVertical: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status ? `${title}, ${status}` : title}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            haptics.tick();
            onToggle();
          }}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 52,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            opacity: pressed ? 0.6 : 1,
          })}>
          <Icon name={icon} size={20} color={color} />
          <View style={{ flex: 1 }}>
            <Txt variant="headline">{title}</Txt>
            {status ? <Txt variant="caption" color={statusColor}>{status}</Txt> : null}
          </View>
          <Icon name={open ? 'chevron.up' : 'chevron.down'} size={13} color={t.textTertiary} />
        </Pressable>
        {quick ? (
          <Button
            title={quick.title}
            accessibilityLabel={quick.accessibilityLabel}
            kind="soft"
            color={color}
            maxScale={1.3}
            style={{ minHeight: 44, minWidth: 76, paddingVertical: spacing.sm, paddingHorizontal: spacing.md }}
            onPress={quick.onPress}
          />
        ) : null}
      </View>
      {always ? <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>{always}</View> : null}
      {open ? <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>{children}</View> : null}
    </Card>
  );
}
