import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { Button, IconButton, Txt } from '@/core/ui/primitives';
import { RulerWheel } from '@/core/ui/wheels';

import { amountText, basketTotals, gramsOf, weighedAs, wheelFor, type BasketItem, type Unit } from './basket';
import { MEALS_COLOR } from './colors';
import { foodIcon } from './foodIcons';
import { formatAmount } from './logic';

/** What has been picked, the amount of one of them, and the button that logs it all. */
export function BasketTray({
  items,
  active,
  mealName,
  onSelect,
  onAmount,
  onUnit,
  onRemove,
  onFavourite,
  onEdit,
  onSubmit,
}: {
  items: BasketItem[];
  active: BasketItem;
  mealName: string;
  onSelect: (key: string) => void;
  onAmount: (amount: number, unit: Unit) => void;
  onUnit: (unit: Unit) => void;
  onRemove: () => void;
  /** Left out for foods that aren't in any list. */
  onFavourite?: () => void;
  onEdit?: () => void;
  onSubmit: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { food, unit, amount } = active;
  const total = basketTotals(items);
  const one = basketTotals([active]);
  const grams = gramsOf(active);
  const state = weighedAs(food);

  return (
    <View
      style={{
        backgroundColor: t.card,
        borderTopWidth: 1,
        borderColor: t.separator,
        paddingTop: spacing.sm,
        paddingBottom: Math.max(insets.bottom, spacing.md),
        gap: spacing.sm,
      }}>
      {items.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
          {items.map((i) => {
            const on = i.food.key === food.key;
            return (
              <Pressable
                key={i.food.key}
                accessibilityRole="button"
                accessibilityLabel={`${i.food.name}, ${amountText(i)}. Change amount`}
                accessibilityState={{ selected: on }}
                onPress={() => onSelect(i.food.key)}
                style={{
                  minHeight: 44,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.xs,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.pill,
                  borderWidth: 2,
                  borderColor: on ? MEALS_COLOR : 'transparent',
                  backgroundColor: t.track,
                }}>
                <Txt maxScale={1.2} style={{ fontSize: 18 }}>{foodIcon(i.food.name)}</Txt>
                <Txt maxScale={1.2} style={{ fontSize: 14, fontWeight: '600' }}>{amountText(i)}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Txt variant="headline" numberOfLines={1} maxScale={1.3}>{food.name}</Txt>
            <Txt variant="caption" numberOfLines={1} maxScale={1.3}>
              {formatAmount(one.protein)} g protein · {one.calories} kcal
              {unit === 'items' && food.serving ? ` · ${food.serving} each` : ''}
              {unit === 'grams' && state ? ` · weighed ${state}` : ''}
            </Txt>
          </View>
          {onFavourite ? (
            <IconButton
              icon={food.favourite ? 'star.fill' : 'star'}
              color={MEALS_COLOR}
              accessibilityLabel={food.favourite ? `Remove ${food.name} from favourites` : `Add ${food.name} to favourites`}
              onPress={onFavourite}
            />
          ) : null}
          {onEdit ? <IconButton icon="pencil" accessibilityLabel={`Edit ${food.name}`} onPress={onEdit} /> : null}
          <IconButton icon="trash" color={t.danger} accessibilityLabel={`Take out ${food.name}`} onPress={onRemove} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {food.grams ? <Chip label="Items" color={MEALS_COLOR} selected={unit === 'items'} onPress={() => onUnit('items')} /> : null}
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Txt variant="title" numberOfLines={1} fit maxScale={1.3} style={{ fontVariant: ['tabular-nums'] }}>{amountText(active)}</Txt>
            {unit === 'items' && grams ? <Txt variant="caption" maxScale={1.2}>about {Math.round(grams)} g</Txt> : null}
          </View>
          {food.grams ? <Chip label="Grams" color={MEALS_COLOR} selected={unit === 'grams'} onPress={() => onUnit('grams')} /> : null}
        </View>
        <RulerWheel
          // A different food or unit has other clicks, so it gets a fresh wheel.
          key={`${food.key}:${unit}`}
          bare
          accessibilityLabel={`${unit === 'items' ? 'Quantity' : 'Weight'} of ${food.name}`}
          value={amount}
          onChange={(v) => onAmount(v, unit)}
          {...wheelFor(active)}
          color={MEALS_COLOR}
          formatValue={(v) => amountText({ ...active, amount: v })}
        />
        <Button
          title={`Add ${items.length === 1 ? '' : `${items.length} foods `}to ${mealName} · ${total.protein} g · ${total.calories} kcal`}
          accessibilityLabel={`Add ${items.length} ${items.length === 1 ? 'food' : 'foods'} to ${mealName}: ${total.protein} grams of protein, ${total.calories} calories`}
          color={MEALS_COLOR}
          maxScale={1.3}
          onPress={onSubmit}
        />
      </View>
    </View>
  );
}
