import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AccessibilityState,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { radius, spacing, useTheme } from '../theme';
import { fillFor, softPair, textIn } from './contrast';
import { haptics } from './haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * A page. Tabs have no navigation bar, so they pass `title` to get a large heading below the status bar;
 * screens pushed on top of the tabs leave it out and use the bar's own title.
 */
export function Screen({
  children,
  scroll = true,
  title,
  eyebrow,
}: {
  children: ReactNode;
  scroll?: boolean;
  title?: string;
  /** Small line above the title, e.g. the date. */
  eyebrow?: string;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const style = { flex: 1, backgroundColor: t.background };
  const content = { padding: spacing.lg, paddingBottom: insets.bottom + 100, gap: spacing.md };
  const heading =
    title !== undefined ? (
      <View style={{ paddingTop: insets.top, gap: 2 }}>
        {eyebrow ? <Txt variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>{eyebrow}</Txt> : null}
        <Text accessibilityRole="header" style={{ fontSize: 34, fontWeight: '700', color: t.text }}>{title}</Text>
      </View>
    ) : null;
  if (!scroll) return <View style={[style, content]}>{heading}{children}</View>;
  return (
    <ScrollView
      style={style}
      contentContainerStyle={content}
      // With a heading the inset is already in the padding; adjusting as well would add it twice.
      contentInsetAdjustmentBehavior={heading ? 'never' : 'automatic'}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled">
      {heading}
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
  fit,
  maxScale,
}: {
  children: ReactNode;
  variant?: TxtVariant;
  style?: StyleProp<TextStyle>;
  /** Adjusted as needed to stay readable on a card or the page. */
  color?: string;
  numberOfLines?: number;
  /** Shrink to stay on `numberOfLines` instead of cutting off. */
  fit?: boolean;
  /** Limit for larger-text settings, for text inside a fixed shape such as a ring. */
  maxScale?: number;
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
    <Text
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={fit}
      minimumFontScale={fit ? 0.6 : undefined}
      maxFontSizeMultiplier={maxScale}
      style={[base[variant], color ? { color: textIn(color, t) } : null, style]}>
      {children}
    </Text>
  );
}

/** Shrinks and dims slightly under the finger. The base for buttons and tappable cards. */
export function Press({
  children,
  onPress,
  style,
  disabled,
  scaleTo = 0.96,
  hitSlop,
  accessibilityLabel,
  accessibilityState,
}: {
  children: ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  scaleTo?: number;
  hitSlop?: number;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
}) {
  const reducedMotion = useReducedMotion();
  const down = useSharedValue(0);
  const feedback = useAnimatedStyle(() => ({
    opacity: disabled ? 0.4 : 1 - down.get() * 0.2,
    transform: [{ scale: reducedMotion ? 1 : 1 - down.get() * (1 - scaleTo) }],
  }));
  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => down.set(withTiming(1, { duration: 80 }))}
      onPressOut={() => down.set(withTiming(0, { duration: 180 }))}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, ...accessibilityState }}
      style={[style, feedback]}>
      {children}
    </AnimatedPressable>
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
  return <Press onPress={onPress} scaleTo={0.985} style={s}>{children}</Press>;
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
  accessibilityLabel,
  maxScale,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'plain' | 'danger';
  color?: string;
  icon?: SFSymbol;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Spoken instead of the title. Needed when the title is empty. */
  accessibilityLabel?: string;
  /** Limits how far large text sizes enlarge it, where space is short. */
  maxScale?: number;
}) {
  const t = useTheme();
  const accent = color ?? t.accent;
  const soft = softPair(kind === 'danger' ? t.danger : accent, t);
  const bg = kind === 'primary' ? fillFor(accent) : kind === 'plain' ? 'transparent' : soft.background;
  const fg = kind === 'primary' ? '#FFFFFF' : kind === 'plain' ? textIn(accent, t) : soft.text;
  return (
    <Press
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      style={[styles.button, { backgroundColor: bg }, style]}>
      {icon ? <SymbolView name={icon} size={16} tintColor={fg} /> : null}
      {title ? <Text maxFontSizeMultiplier={maxScale} style={{ color: fg, fontSize: 16, fontWeight: '600', textAlign: 'center', flexShrink: 1 }}>{title}</Text> : null}
    </Press>
  );
}

/** A quiet icon-only button with a full-size touch area. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
  size = 18,
  disabled,
}: {
  icon: SFSymbol;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  size?: number;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Press
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptics.tick();
        onPress();
      }}
      style={styles.iconButton}>
      <SymbolView name={icon} size={size} tintColor={color ?? t.textSecondary} />
    </Press>
  );
}

/** The same way into a module's history from every Today card. */
export function HistoryButton({ of, onPress }: { of: string; onPress: () => void }) {
  return <IconButton icon="calendar" accessibilityLabel={`${of} history`} onPress={onPress} />;
}

/** A round progress track that glides to its new value. */
export function ProgressArc({ progress, size, stroke, color }: { progress: number; size: number; stroke: number; color?: string }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withTiming(p, { duration: 600 }));
  }, [p, shown]);
  // Hidden at zero, where the rounded end would still draw a dot.
  const arc = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - shown.get()),
    strokeOpacity: shown.get() > 0.002 ? 1 : 0,
  }));
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.track} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color ?? t.accent}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${c} ${c}`}
        animatedProps={arc}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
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
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <ProgressArc progress={progress} size={size} stroke={stroke} color={color} />
      {children}
    </View>
  );
}

export function ProgressBar({ progress, color }: { progress: number; color?: string }) {
  const t = useTheme();
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withTiming(p, { duration: 600 }));
  }, [p, shown]);
  const bar = useAnimatedStyle(() => ({ width: `${shown.get() * 100}%` }));
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: t.track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', backgroundColor: color ?? t.accent, borderRadius: 4 }, bar]} />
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
  badge,
  last,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: SFSymbol;
  iconColor?: string;
  onPress?: () => void;
  /** A control of its own, beside the tappable part of the row. */
  right?: ReactNode;
  /** Decoration at the end, part of the tappable row. Replaces the chevron. */
  badge?: ReactNode;
  last?: boolean;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const body = (
    <>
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
      {badge}
      {onPress && !right && !badge ? <SymbolView name="chevron.right" size={13} tintColor={t.textTertiary} /> : null}
    </>
  );
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center' },
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.separator },
      ]}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}>
          {body}
        </Pressable>
      ) : (
        <View style={styles.row}>{body}</View>
      )}
      {right ? <View style={{ paddingRight: spacing.lg }}>{right}</View> : null}
    </View>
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
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  group: { borderRadius: radius.md, overflow: 'hidden', borderCurve: 'continuous' },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, paddingHorizontal: spacing.lg, minHeight: 48 },
  rowIcon: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
});
