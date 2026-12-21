import { Gauge, HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, gaugeStyle, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';
import { createWidget } from 'expo-widgets';

/**
 * Home & Lock Screen widget: today's progress for every enabled module.
 *
 * ⚠️ Widget rules (expo-widgets): this function is serialised and runs in the
 * widget's own tiny runtime. Inside it you may only use the props, the
 * environment and @expo/ui SwiftUI components/modifiers — no hooks, no async,
 * and no values from outside the function (put helpers *inside* it).
 * The app pushes props via src/core/widgetSync.ts.
 */
export interface WidgetItem {
  id: string;
  name: string;
  /** SF Symbol */
  icon: string;
  /** e.g. "1.2 / 1.9 L" */
  short: string;
  /** 0–1 */
  ratio: number;
  color: string;
}

export interface DailyProgressProps {
  /** YYYY-MM-DD the data belongs to */
  date: string;
  /** 0–1 average across modules */
  overall: number;
  streak: number;
  items: WidgetItem[];
  /** Deep link opened when the widget is tapped (differs between release and dev builds). */
  url?: string;
}

const DailyProgress = (props: DailyProgressProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily ?? 'systemSmall';
  const pct = (r: number) => `${Math.round(Math.min(1, Math.max(0, r)) * 100)}%`;
  const items = props.items ?? [];
  const first = items[0];
  const url = props.url || 'betterme://';

  if (family === 'accessoryInline') {
    const text = first ? `${first.name} ${first.short}` : `Today ${pct(props.overall)}`;
    return <Text modifiers={[widgetURL(url)]}>{text}</Text>;
  }

  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={Math.min(1, props.overall)}
        modifiers={[gaugeStyle('circularCapacity'), widgetURL(url), containerBackground('clear', 'widget')]}
        currentValueLabel={<Text>{pct(props.overall)}</Text>}>
        <Text>Today</Text>
      </Gauge>
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[widgetURL(url), containerBackground('clear', 'widget')]}>
        {items.slice(0, 3).map((it) => (
          <HStack key={it.id} spacing={4}>
            <Image systemName={it.icon as never} size={11} />
            <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' })]}>{it.short}</Text>
          </HStack>
        ))}
        {items.length === 0 ? <Text>Open Better Me</Text> : null}
      </VStack>
    );
  }

  // Home Screen: small / medium
  const shown = family === 'systemSmall' ? items.slice(0, 3) : items.slice(0, 4);
  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[widgetURL(url), containerBackground({ type: 'material', material: 'regular' }, 'widget')]}>
      <HStack>
        <Text modifiers={[font({ textStyle: 'headline', design: 'rounded' })]}>Today</Text>
        <Spacer />
        <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
          {props.streak > 0 ? `🔥 ${props.streak}` : pct(props.overall)}
        </Text>
      </HStack>
      {shown.map((it) => (
        <VStack key={it.id} alignment="leading" spacing={3}>
          <HStack spacing={5}>
            <Image systemName={it.icon as never} size={12} color={it.color} />
            <Text modifiers={[font({ textStyle: 'caption', weight: 'medium' })]}>{it.short}</Text>
          </HStack>
          <ProgressView value={Math.min(1, it.ratio)} modifiers={[foregroundStyle(it.color)]} />
        </VStack>
      ))}
      {shown.length === 0 ? (
        <Text modifiers={[font({ textStyle: 'caption' })]}>Open the app to get started.</Text>
      ) : null}
      <Spacer />
    </VStack>
  );
};

export default createWidget<DailyProgressProps>('DailyProgress', DailyProgress, {
  date: '',
  overall: 0,
  streak: 0,
  items: [],
});
