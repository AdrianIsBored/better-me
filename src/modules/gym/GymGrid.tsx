import { useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { useAsync } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { spacing, useTheme } from '@/core/theme';
import { addDays, fromDateKey, type DateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, IconButton, Txt } from '@/core/ui/primitives';

import { gymDaySets, markWent, unmarkWent } from './data';
import { GYM_COLOR } from './GymCard';
import { GRID_WEEKS, gymGrid } from './logic';
import { shortDate } from './parts';

const CELL = 14;
const STEP = CELL + 3;
const TOP = 16; // room for month names
/** Opacity per level. Dark mode starts higher, or the lightest day looks like an empty square. */
const SHADE = { light: [0, 0.35, 0.55, 0.78, 1], dark: [0, 0.6, 0.73, 0.87, 1] };

/** A year of gym days, like GitHub's contribution graph. Tap a square to see or fill in that day. */
export function GymGrid({ ctx, today, refresh }: { ctx: ModuleContext; today: DateKey; refresh: number }) {
  const t = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const [view, setView] = useState(0);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const sets = useAsync(() => gymDaySets(ctx, addDays(today, -7 * GRID_WEEKS)), [refresh, today]);
  if (!sets) return null;

  const { days, months } = gymGrid(today, sets);
  const shade = t.dark ? SHADE.dark : SHADE.light;
  const count = days.filter((d) => d.level > 0).length;
  const width = GRID_WEEKS * STEP;
  const height = TOP + 7 * STEP;
  const pickedSets = picked ? sets.get(picked) : undefined;
  const first = days[0].date;

  const describe = (date: DateKey) => {
    const n = sets.get(date);
    return `${shortDate(fromDateKey(date))}${n === undefined ? '' : n ? ` · ${n} ${n === 1 ? 'set' : 'sets'}` : ' · went'}`;
  };

  /** The day before or after the picked one. With nothing picked, starts at today. */
  const move = (by: 1 | -1) => {
    const date = picked ? addDays(picked, by) : today;
    const day = days.find((d) => d.date === date);
    if (!day) return;
    setPicked(date);
    scroll.current?.scrollTo({ x: Math.max(0, Math.min(width - view, day.col * STEP - view / 2)), animated: true });
  };

  return (
    <Card>
      <Txt variant="headline">
        {count} gym {count === 1 ? 'day' : 'days'} in the last year
      </Txt>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setView(e.nativeEvent.layout.width)}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={`Gym calendar, ${count} ${count === 1 ? 'day' : 'days'} in the last year`}
          accessibilityHint="Swipe up or down to move between days"
          accessibilityValue={{
            text: picked ? `${describe(picked)}${pickedSets === undefined ? ' · no gym' : ''}` : 'No day picked',
          }}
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
                fill={d.level ? GYM_COLOR : t.track}
                fillOpacity={d.level ? shade[d.level] : 1}
                stroke={d.date === picked ? t.text : d.date === today ? GYM_COLOR : 'none'}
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
          {pickedSets ? null : (
            <Button
              title={pickedSets === undefined ? 'I went' : 'Remove'}
              kind={pickedSets === undefined ? 'soft' : 'plain'}
              color={GYM_COLOR}
              onPress={() => {
                haptics.success();
                void (pickedSets === undefined ? markWent : unmarkWent)(ctx, picked);
              }}
            />
          )}
        </>
      ) : (
        <Txt variant="caption">Darker means more sets. Tap a day to see it or mark that you went.</Txt>
      )}
    </Card>
  );
}
