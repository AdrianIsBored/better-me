import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';
import { createWidget } from 'expo-widgets';

/**
 * Home & Lock Screen widget: a line of text for the day (the verse).
 * Same rules as DailyProgressWidget: nothing from outside the function.
 */
export interface VerseProps {
  text: string;
  caption: string;
  url?: string;
}

const VerseOfTheDay = (props: VerseProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily ?? 'systemSmall';
  const url = props.url || 'betterme://';
  const text = props.text || 'Open Better Me';

  if (family === 'accessoryInline') {
    return <Text modifiers={[widgetURL(url)]}>{props.caption || text}</Text>;
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(url), containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ textStyle: 'caption', design: 'serif' }), minimumScaleFactor(0.6)]}>{text}</Text>
        <Text modifiers={[font({ textStyle: 'caption2', weight: 'semibold' })]}>{props.caption}</Text>
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[widgetURL(url), containerBackground({ type: 'material', material: 'regular' }, 'widget')]}>
      <Text
        modifiers={[
          font({ textStyle: family === 'systemSmall' ? 'footnote' : 'body', design: 'serif' }),
          minimumScaleFactor(0.6),
        ]}>
        {text}
      </Text>
      <Spacer />
      <HStack spacing={4}>
        <Image systemName="book.fill" size={10} />
        <Text
          modifiers={[
            font({ textStyle: 'caption', weight: 'semibold' }),
            foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
          ]}>
          {props.caption}
        </Text>
      </HStack>
    </VStack>
  );
};

export default createWidget<VerseProps>('VerseOfTheDay', VerseOfTheDay, { text: '', caption: '' });
