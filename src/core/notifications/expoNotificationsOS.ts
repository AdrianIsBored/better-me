import * as Notifications from 'expo-notifications';

import type { NotificationOS } from './NotificationScheduler';
import type { NotificationCategoryDef } from './types';

/** expo-notifications implementation of NotificationOS. */
export const expoNotificationsOS: NotificationOS = {
  async getPending() {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.map((r) => ({ id: r.identifier, data: (r.content.data ?? {}) as Record<string, unknown> }));
  },

  async schedule(c, extraData) {
    return Notifications.scheduleNotificationAsync({
      identifier: c.key,
      content: {
        title: c.title,
        body: c.body,
        data: { ...(c.data ?? {}), ...extraData },
        categoryIdentifier: c.categoryId,
        sound: 'default',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: c.fireAt },
    });
  },

  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },

  async setCategories(categories: NotificationCategoryDef[], actionsOpenApp: boolean) {
    for (const cat of categories) {
      await Notifications.setNotificationCategoryAsync(
        cat.id,
        cat.actions.map((a) => ({
          identifier: a.id,
          buttonTitle: a.title,
          options: {
            opensAppToForeground: a.opensApp ?? actionsOpenApp,
            isDestructive: a.destructive ?? false,
            isAuthenticationRequired: false,
          },
        })),
      );
    }
  },
};

export async function ensurePermission(ask: boolean): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!ask || !current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return res.granted;
}
