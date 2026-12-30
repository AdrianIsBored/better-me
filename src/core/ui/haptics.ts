import * as Haptics from 'expo-haptics';

/** One place for haptics, so the whole app feels the same. Never throws. */
export const haptics = {
  /** One wheel click. */
  tick: () => void Haptics.selectionAsync().catch(() => undefined),
  /** A button press or a checked-off item. */
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined),
  /** Something was logged or a goal was reached. */
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
};
