/** Small form pieces shared by the Meals screens. */
import type { ReactNode } from 'react';
import { ScrollView, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, useTheme } from '@/core/theme';
import { Chip } from '@/core/ui/Chip';
import { Txt } from '@/core/ui/primitives';

import { MEAL_LABEL, MEAL_SLOTS, type MealSlot } from './logic';
import { MEALS_COLOR } from './MealsCard';

/** Like core's Screen, but keeps focused inputs above the keyboard. */
export function FormScreen({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.background }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + 100, gap: spacing.md }}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive">
      {children}
    </ScrollView>
  );
}

export function Field({ label, numeric, ...props }: TextInputProps & { label: string; numeric?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: spacing.xs }}>
      <Txt variant="caption">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        returnKeyType="done"
        placeholderTextColor={t.textTertiary}
        style={{ backgroundColor: t.track, color: t.text, borderRadius: radius.sm, padding: spacing.md, fontSize: 16 }}
        {...props}
      />
    </View>
  );
}

export function MealChips({ value, onChange }: { value: MealSlot | undefined; onChange: (m: MealSlot) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {MEAL_SLOTS.map((m) => (
        <Chip key={m} label={MEAL_LABEL[m]} selected={m === value} color={MEALS_COLOR} onPress={() => onChange(m)} />
      ))}
    </View>
  );
}
