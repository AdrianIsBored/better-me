/** Priority tiers used by the scheduler when there are more reminders than iOS slots. */
export const Priority = {
  /** Nice to have: follow-up nudges. */
  low: 10,
  /** Regular reminders. */
  normal: 50,
  /** Must not be dropped: e.g. the morning prompt, a daily Bible reminder. */
  high: 90,
} as const;

export interface NotificationCandidate {
  /** Unique and stable for the same reminder across re-plans, e.g. "water:2026-12-21:0930". */
  key: string;
  moduleId: string;
  fireAt: Date;
  title: string;
  body: string;
  priority: number;
  /** Category id (registered by the module) for action buttons. */
  categoryId?: string;
  data?: Record<string, unknown>;
  /** Fire even during quiet hours (use sparingly). */
  ignoreQuietHours?: boolean;
}

export interface NotificationActionDef {
  id: string;
  title: string;
  /** Force the app open for this action regardless of the global setting. */
  opensApp?: boolean;
  destructive?: boolean;
}

export interface NotificationCategoryDef {
  /** Letters, digits and underscores only. */
  id: string;
  actions: NotificationActionDef[];
}
