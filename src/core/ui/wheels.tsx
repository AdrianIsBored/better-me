import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, GestureHandlerRootView, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { radius, spacing, useTheme } from '../theme';
import { haptics } from './haptics';
import { Icon, ProgressArc, Txt } from './primitives';
import { useWheel } from './useWheel';
import { angleDelta, clamp, flick, isOnRing, maxIndex } from './wheelMath';

interface WheelBase {
  value: number;
  /** Called once per click with the new value, always a multiple of `step` from `min` and inside min…max. */
  onChange: (value: number) => void;
  min?: number;
  max: number;
  step: number;
  color?: string;
  /** Spoken name, e.g. "Water to add". */
  accessibilityLabel: string;
  /** How the value is shown and spoken, e.g. (v) => `${v} ml`. */
  formatValue?: (value: number) => string;
}

export interface DialWheelProps extends WheelBase {
  /** How much one full turn adds. */
  perTurn: number;
  /** 0–1 shown as the filled arc behind the dial (e.g. today's progress). */
  progress?: number;
  size?: number;
  /** Shown in the middle. */
  children?: ReactNode;
}

export type RulerWheelProps = WheelBase & {
  label?: string;
  /** Leave the value out because the caller shows it. VoiceOver still reads it. */
  bare?: boolean;
};

/** VoiceOver: swipe up or down to change the value one click at a time. */
function adjustable(label: string, spoken: string, nudge: (direction: 1 | -1) => void) {
  return {
    accessible: true,
    accessibilityRole: 'adjustable' as const,
    accessibilityLabel: label,
    accessibilityValue: { text: spoken },
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: (e: AccessibilityActionEvent) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1),
  };
}

/** Thinner on a small dial, to leave room for the number. `band` runs from the outer edge to the inside of the ring: everything there turns the dial. */
const dialShape = (size: number) => {
  const [arc, gap, ring] = size < 200 ? [6, 4, 28] : [8, 6, 34];
  return { arc, gap, ring, band: arc + gap + ring };
};

/** Space for the middle of a dial of this size. */
export const dialCentre = (size: number) => size - 2 * dialShape(size).band - spacing.sm;

/** A ring you turn with a finger. Clockwise adds, anticlockwise takes away, for as many turns as you like. */
export function DialWheel({
  value,
  onChange,
  min = 0,
  max,
  step,
  perTurn,
  progress = 0,
  size = 240,
  color,
  accessibilityLabel,
  formatValue = String,
  children,
}: DialWheelProps) {
  const t = useTheme();
  const accent = color ?? t.accent;
  const { arc, gap, ring, band } = dialShape(size);
  const { position, index, grab, nudge } = useWheel({ value, onChange, min, max, step });
  const last = maxIndex({ min, max, step });
  const radiansPerClick = (step / perTurn) * Math.PI * 2;

  /** The finger's angle, or null while it is too close to the middle for an angle to mean anything. */
  const finger = useSharedValue<number | null>(null);
  const turning = useSharedValue(false);

  const pan = usePanGesture({
    maxPointers: 1,
    // Far less than a scroll view needs, so a drag that starts on the ring always turns the dial.
    minDistance: 1,
    onTouchesDown: (e) => {
      'worklet';
      const touch = e.changedTouches[0];
      // Outside the ring this isn't ours: let the page scroll.
      if (e.numberOfTouches === 1 && touch && !isOnRing(touch.x, touch.y, size, band)) GestureStateManager.fail(e.handlerTag);
    },
    onBegin: (e) => {
      'worklet';
      finger.set(Math.atan2(e.y - size / 2, e.x - size / 2));
    },
    onActivate: () => {
      'worklet';
      turning.set(true);
      grab();
    },
    onUpdate: (e) => {
      'worklet';
      const x = e.x - size / 2;
      const y = e.y - size / 2;
      if (Math.hypot(x, y) < size / 8) {
        finger.set(null);
        return;
      }
      const angle = Math.atan2(y, x);
      const from = finger.get();
      finger.set(angle);
      if (from === null) return;
      position.set(clamp(grab() + angleDelta(from, angle) / radiansPerClick, 0, last));
    },
    onFinalize: () => {
      'worklet';
      if (!turning.get()) return;
      turning.set(false);
      position.set(withTiming(index.get(), { duration: 140 }));
    },
  });

  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${position.get() * radiansPerClick}rad` }] }));

  const middle = size / 2;
  const ringRadius = middle - arc - gap - ring / 2;
  const box = { width: size, height: size };

  return (
    <View style={[box, styles.centred]}>
      {/* Exactly the size of the ring, so touch positions are measured from its corner. */}
      <GestureHandlerRootView style={[StyleSheet.absoluteFill, box]}>
        <GestureDetector gesture={pan}>
          <View style={box} {...adjustable(accessibilityLabel, formatValue(value), nudge)}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <ProgressArc progress={progress} size={size} stroke={arc} color={accent} />
            </View>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, turn]}>
              <Svg width={size} height={size}>
                <Circle cx={middle} cy={middle} r={ringRadius} stroke={t.track} strokeWidth={ring} fill="none" />
                <DialTicks middle={middle} ringRadius={ringRadius} clicksPerTurn={perTurn / step} />
                <Circle cx={middle} cy={middle - ringRadius} r={ring / 2 - 6} fill={accent} />
              </Svg>
            </Animated.View>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      <View pointerEvents="box-none" style={[styles.centred, { width: dialCentre(size), height: dialCentre(size) }]}>
        {children}
      </View>
    </View>
  );
}

function DialTicks({ middle, ringRadius, clicksPerTurn }: { middle: number; ringRadius: number; clicksPerTurn: number }) {
  const t = useTheme();
  const clicks = Math.max(1, Math.round(clicksPerTurn));
  const between = Math.max(1, Math.round(60 / clicks));
  const count = clicks * between;
  const lines = (major: boolean) => {
    const half = major ? 7 : 3;
    let d = '';
    for (let i = 0; i < count; i++) {
      if ((i % between === 0) !== major) continue;
      const a = (i / count) * Math.PI * 2 - Math.PI / 2;
      const at = (r: number) => `${(middle + r * Math.cos(a)).toFixed(2)} ${(middle + r * Math.sin(a)).toFixed(2)}`;
      d += `M${at(ringRadius - half)}L${at(ringRadius + half)}`;
    }
    return d;
  };
  return (
    <>
      <Path d={lines(false)} stroke={t.textTertiary} strokeOpacity={0.5} strokeWidth={1.5} strokeLinecap="round" />
      <Path d={lines(true)} stroke={t.textSecondary} strokeWidth={2} strokeLinecap="round" />
    </>
  );
}

const TICK_GAP = 11;
const MAJOR = 5;
const RULER_HEIGHT = 48;

/** A ruler you flick sideways under a fixed marker. Only the visible ticks exist, so long ranges stay smooth. */
export function RulerWheel({
  value,
  onChange,
  min = 0,
  max,
  step,
  color,
  label,
  bare,
  accessibilityLabel,
  formatValue = String,
}: RulerWheelProps) {
  const t = useTheme();
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const { position, index, grab, nudge } = useWheel({ value, onChange, min, max, step });
  const last = maxIndex({ min, max, step });
  const from = useSharedValue(0);
  const touched = useSharedValue(false);

  const pan = usePanGesture({
    maxPointers: 1,
    activeOffsetX: [-5, 5],
    failOffsetY: [-10, 10],
    onBegin: () => {
      'worklet';
      // A touch catches the ruler while it is still gliding.
      touched.set(true);
      from.set(grab());
    },
    onActivate: (e) => {
      'worklet';
      from.set(grab() + e.translationX / TICK_GAP);
    },
    onUpdate: (e) => {
      'worklet';
      grab();
      position.set(clamp(from.get() - e.translationX / TICK_GAP, 0, last));
    },
    onDeactivate: (e) => {
      'worklet';
      touched.set(false);
      const speed = reducedMotion ? 0 : -e.velocityX / TICK_GAP;
      const glide = flick(position.get(), speed, index.get(), { min, max, step });
      position.set(withTiming(glide.index, { duration: glide.duration, easing: Easing.out(Easing.cubic) }));
    },
    onFinalize: () => {
      'worklet';
      // Only a tap, or the page scrolled instead: settle where it stopped.
      if (!touched.get()) return;
      touched.set(false);
      position.set(withTiming(index.get(), { duration: 140 }));
    },
  });

  // Half the visible ticks, rounded up to a major one so the pattern lines up when it repeats.
  const half = (Math.ceil(width / 2 / TICK_GAP / MAJOR) + 1) * MAJOR;
  const stripWidth = 2 * half * TICK_GAP;
  const middle = width / 2;

  // Two sliding windows cut the ticks off at min and max; their contents are moved back by the same amount.
  const hiddenLeft = (p: number) => {
    'worklet';
    return Math.max(0, middle - p * TICK_GAP - 1);
  };
  const hiddenRight = (p: number) => {
    'worklet';
    return Math.max(0, middle - (last - p) * TICK_GAP - 1);
  };
  const windowLeft = useAnimatedStyle(() => ({ transform: [{ translateX: hiddenLeft(position.get()) }] }));
  const windowRight = useAnimatedStyle(() => ({
    transform: [{ translateX: -hiddenLeft(position.get()) - hiddenRight(position.get()) }],
  }));
  const strip = useAnimatedStyle(() => {
    const p = position.get();
    const shift = (p - Math.floor(p / MAJOR) * MAJOR) * TICK_GAP;
    return { transform: [{ translateX: hiddenRight(p) + middle - stripWidth / 2 - shift }] };
  });

  const lines = (major: boolean) => {
    const h = major ? 22 : 12;
    let d = '';
    for (let i = 0; i <= 2 * half; i++) {
      if ((i % MAJOR === 0) === major) d += `M${i * TICK_GAP} ${(RULER_HEIGHT - h) / 2}v${h}`;
    }
    return d;
  };

  return (
    <View style={styles.ruler} {...adjustable(accessibilityLabel, formatValue(value), nudge)}>
      {bare ? null : (
        <View style={styles.rulerText}>
          {label ? <Txt variant="caption">{label}</Txt> : null}
          <Txt variant="title" numberOfLines={1} fit style={{ fontVariant: ['tabular-nums'] }}>{formatValue(value)}</Txt>
        </View>
      )}
      <GestureHandlerRootView style={{ height: RULER_HEIGHT }}>
        <GestureDetector gesture={pan}>
          <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            style={[styles.rulerTrack, { backgroundColor: t.track }]}>
            {width > 0 ? (
              <Animated.View pointerEvents="none" style={[styles.window, windowLeft]}>
                <Animated.View style={[styles.window, windowRight]}>
                  <Animated.View style={[{ width: stripWidth + 2, height: RULER_HEIGHT }, strip]}>
                    <Svg width={stripWidth + 2} height={RULER_HEIGHT}>
                      <Path d={lines(false)} stroke={t.textTertiary} strokeOpacity={0.6} strokeWidth={1.5} strokeLinecap="round" />
                      <Path d={lines(true)} stroke={t.textSecondary} strokeWidth={2} strokeLinecap="round" />
                    </Svg>
                  </Animated.View>
                </Animated.View>
              </Animated.View>
            ) : null}
            <View pointerEvents="none" style={[styles.marker, { backgroundColor: color ?? t.accent }]} />
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}

export interface CheckButtonProps {
  checked: boolean;
  onPress: () => void;
  color?: string;
  size?: number;
  accessibilityLabel: string;
  /** Shown beside the check; the whole row then ticks it. */
  children?: ReactNode;
}

/** A round check that pops and gives a haptic when ticked. */
export function CheckButton({ checked, onPress, color, size = 32, accessibilityLabel, children }: CheckButtonProps) {
  const t = useTheme();
  const accent = color ?? t.accent;
  const reducedMotion = useReducedMotion();
  const fill = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    fill.set(withTiming(checked ? 1 : 0, { duration: 160 }));
  }, [checked, fill]);

  const press = () => {
    if (checked) haptics.tick();
    else haptics.tap();
    if (!reducedMotion && !checked) {
      scale.set(withSequence(withTiming(0.82, { duration: 80 }), withSpring(1, { damping: 9, stiffness: 260 })));
    }
    onPress();
  };

  const ring = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const disc = useAnimatedStyle(() => ({ opacity: fill.get(), transform: [{ scale: 0.5 + fill.get() * 0.5 }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };

  return (
    <Pressable
      onPress={press}
      hitSlop={children ? undefined : Math.max(0, (44 - size) / 2)}
      style={children ? styles.checkRow : undefined}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked }}>
      <Animated.View style={[round, styles.centred, ring]}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 2, borderColor: checked ? accent : t.textTertiary }]} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.centred, { borderRadius: size / 2, backgroundColor: accent }, disc]}>
          <Icon name="checkmark" size={size * 0.5} color="#FFFFFF" />
        </Animated.View>
      </Animated.View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  centred: { alignItems: 'center', justifyContent: 'center' },
  checkRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ruler: { alignSelf: 'stretch', gap: spacing.sm },
  rulerText: { alignItems: 'center' },
  rulerTrack: { height: RULER_HEIGHT, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center' },
  window: { position: 'absolute', left: 0, top: 0, width: '100%', height: RULER_HEIGHT, overflow: 'hidden' },
  marker: { width: 3, height: RULER_HEIGHT - 12, marginTop: 6, borderRadius: 1.5 },
});
