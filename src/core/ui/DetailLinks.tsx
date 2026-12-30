import { View } from 'react-native';

import { spacing } from '../theme';
import { Button } from './primitives';

/** Undo and History at the end of a dial's details. */
export function DetailLinks({
  of,
  color,
  canUndo,
  onUndo,
  onHistory,
}: {
  of: string;
  color: string;
  canUndo: boolean;
  onUndo: () => void;
  onHistory: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <Button
        title="Undo last"
        accessibilityLabel={`Undo the last ${of.toLowerCase()} entry`}
        icon="arrow.uturn.backward"
        kind="plain"
        color={color}
        disabled={!canUndo}
        style={{ flex: 1, minHeight: 44 }}
        onPress={onUndo}
      />
      <Button title="History" accessibilityLabel={`${of} history`} icon="calendar" kind="plain" color={color} style={{ flex: 1, minHeight: 44 }} onPress={onHistory} />
    </View>
  );
}
