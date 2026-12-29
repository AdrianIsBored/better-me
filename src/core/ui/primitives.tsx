import * as Haptics from 'expo-haptics';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { radius, spacing, useTheme } from '../theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const style = { flex: 1, backgroundColor: t.background };
  const content = { padding: spacing.lg, paddingBottom: insets.bottom + 100, gap: spacing.md };
  if (!scroll) return <View style={[style, content]}>{children}</View>;
  return (
    <ScrollView
      style={style}
      contentContainerStyle={content}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

type TxtVariant = 'title' | 'headline' | 'body' | 'secondary' | 'caption' | 'big';

export function Txt({
  children,
  variant = 'body',
  style,
  color,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: TxtVariant;
  style?: StyleProp<TextStyle>;
  color?: string;
  numberOfLines?: number;
}) {
  const t = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    big: { fontSize: 34, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] },
    title: { fontSize: 22, fontWeight: '700', color: t.text },
    headline: { fontSize: 17, fontWeight: '600', color: t.text },
    body: { fontSize: 16, color: t.text },
    secondary: { fontSize: 15, color: t.textSecondary },
    caption: { fontSize: 13, color: t.textSecondary },
  };
  return (
    <Text numberOfLines={numberOfLines} style={[base[variant], color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const s = [styles.card, { backgroundColor: t.card }, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && { backgroundColor: t.cardPressed }]}>
      {children}
    </Pressable>
  );
}

export function Icon({ name, size = 20, color }: { name: SFSymbol; size?: number; color?: string }) {
  const t = useTheme();
  return <SymbolView name={name} size={size} tintColor={color ?? t.text} />;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  color,
  icon,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'plain' | 'danger';
  color?: string;
  icon?: SFSymbol;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const accent = color ?? t.accent;
  const bg = kind === 'primary' ? accent : kind === 'soft' ? `${accent}22` : kind === 'danger' ? `${t.danger}1F` : 'transparent';
  const fg = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? t.danger : accent;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}>
      {icon ? <SymbolView name={icon} size={16} tintColor={fg} /> : null}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function ProgressRing({
  progress,
  size = 64,
  stroke = 7,
  color,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? t.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function ProgressBar({ progress, color }: { progress: number; color?: string }) {
  const t = useTheme();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: t.track, overflow: 'hidden' }}>
      <View
        style={{
          width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`,
          height: '100%',
          backgroundColor: color ?? t.accent,
          borderRadius: 4,
        }}
      />
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Txt variant="caption" style={{ marginTop: spacing.md, marginLeft: spacing.xs, textTransform: 'uppercase', letterSpacing: 0.6 }}>
      {children}
    </Txt>
  );
}

/** A grouped list like iOS Settings. */
export function Group({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <View style={[styles.group, { backgroundColor: t.card }]}>{children}</View>;
}

export function Row({
  title,
  subtitle,
  value,
  icon,
  iconColor,
  onPress,
  right,
  last,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: SFSymbol;
  iconColor?: string;
  onPress?: () => void;
  right?: ReactNode;
  last?: boolean;
}) {
  const t = useTheme();
  const body = (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.separator }]}>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: iconColor ?? t.accent }]}>
          <SymbolView name={icon} size={15} tintColor="#FFFFFF" />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt>{title}</Txt>
        {subtitle ? <Txt variant="caption">{subtitle}</Txt> : null}
      </View>
      {value ? <Txt variant="secondary">{value}</Txt> : null}
      {right}
      {onPress && !right ? <SymbolView name="chevron.right" size={13} tintColor={t.textTertiary} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: t.cardPressed }}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, borderCurve: 'continuous' },
  button: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  group: { borderRadius: radius.md, overflow: 'hidden', borderCurve: 'continuous' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, paddingHorizontal: spacing.lg, minHeight: 48 },
  rowIcon: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
});
