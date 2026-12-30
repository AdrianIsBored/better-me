import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { spacing, useTheme } from '../theme';
import { addDays, fromDateKey, type DateKey } from '../time';
import { haptics } from './haptics';
import { IconButton, Txt } from './primitives';
import { GRID_WEEKS, yearGrid } from './yearGridLogic';

const CELL = 14;
const STEP = CELL + 3;
const TOP = 16; // room for month names
/** Opacity per level. Dark mode starts higher, or the lightest day looks like an empty square. */
const SHADE = { light: [0, 0.35, 0.55, 0.78, 1], dark: [0, 0.6, 0.73, 0.87, 1] };

/**
 * A year of days, like GitHub's contribution graph. Tapping a square picks that day;
 * `children` draws what goes under the date (details, buttons).
 */
export function YearGrid({
  today,
  levels,
  isOff,
  color,
  label,
  describe,
  hint,
  children,
}: {
  today: DateKey;
  /** 0–4 per day; days left out are empty. */
  levels: ReadonlyMap<DateKey, number>;
  /** Empty days that don't count, drawn fainter than missed ones. */
  isOff?: (date: DateKey) => boolean;
  color: string;
  /** Spoken name of the whole grid. */
  label: string;
  /** What to say about a day, e.g. "Mon, Dec 28 · 9 sets". */
  describe: (date: DateKey) => string;
  /** Shown until a day is picked. */
  hint?: string;
  children?: (picked: DateKey) => ReactNode;
}) {
  const t = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const [view, setView] = useState(0);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const { days, months } = yearGrid(today, levels);
  const shade = t.dark ? SHADE.dark : SHADE.light;
  const width = GRID_WEEKS * STEP;
  const height = TOP + 7 * STEP;
  const first = days[0].date;

  /** The day before or after the picked one. With nothing picked, starts at today. */
  const move = (by: 1 | -1) => {
    const date = picked ? addDays(picked, by) : today;
    const day = days.find((d) => d.date === date);
    if (!day) return;
    setPicked(date);
    scroll.current?.scrollTo({ x: Math.max(0, Math.min(width - view, day.col * STEP - view / 2)), animated: true });
  };

  return (
    <View style={{ gap: spacing.md }}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setView(e.nativeEvent.layout.width)}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityHint="Swipe up or down to move between days"
          accessibilityValue={{ text: picked ? describe(picked) : 'No day picked' }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          onPress={(e) => {
            const col = Math.floor(e.nativeEvent.locationX / STEP);
            const row = Math.floor((e.nativeEvent.locationY - TOP) / STEP);
            const day = days.find((d) => d.col === col && d.row === row);
            if (!day) return;
            haptics.tick();
            setPicked(day.date === picked ? null : day.date);
          }}>
          <Svg width={width} height={height} pointerEvents="none">
            {months.map((m) => (
              <SvgText key={m.date} x={m.col * STEP} y={10} fontSize={10} fill={t.textSecondary}>
                {fromDateKey(m.date).toLocaleDateString(undefined, { month: 'short' })}
              </SvgText>
            ))}
            {days.map((d) => (
              <Rect
                key={d.date}
                x={d.col * STEP + 1}
                y={TOP + d.row * STEP + 1}
                width={CELL}
                height={CELL}
                rx={3}
                fill={d.level ? color : t.track}
                fillOpacity={d.level ? shade[d.level] : isOff?.(d.date) ? 0.4 : 1}
                stroke={d.date === picked ? t.text : d.date === today ? color : 'none'}
                strokeWidth={1.5}
              />
            ))}
          </Svg>
        </Pressable>
      </ScrollView>
      {picked ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <IconButton icon="chevron.left" accessibilityLabel="Previous day" disabled={picked <= first} onPress={() => move(-1)} />
            <Txt variant="secondary" style={{ flex: 1, textAlign: 'center' }}>{describe(picked)}</Txt>
            <IconButton icon="chevron.right" accessibilityLabel="Next day" disabled={picked >= today} onPress={() => move(1)} />
          </View>
          {children?.(picked)}
        </>
      ) : hint ? (
        <Txt variant="caption">{hint}</Txt>
      ) : null}
    </View>
  );
}
