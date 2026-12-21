/**
 * Typed event bus. Modules never import each other; they talk through events.
 *
 * Modules add their own events by augmenting AppEvents:
 *
 *   declare module '@/core/events' {
 *     interface AppEvents { 'water:logged': { ml: number } }
 *   }
 */
export interface AppEvents {
  'settings:changed': { namespace: string; key: string };
  'module:toggled': { moduleId: string; enabled: boolean };
  /** "I'm up" was tapped (in the app or from the morning notification). */
  'day:awake': { dateKey: string; at: number };
  /** Day types, rules or blocks changed. */
  'schedule:changed': { dateKey?: string };
  /** A module's logged data changed (Today, streaks and widgets refresh). */
  'progress:changed': { moduleId: string; dateKey: string };
  'backup:imported': Record<string, never>;
  /** The app came to the foreground (also fires once at boot). */
  'app:foreground': Record<string, never>;
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private handlers = new Map<string, Set<Handler<unknown>>>();

  on<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): () => void {
    const set = this.handlers.get(event as string) ?? new Set();
    set.add(handler as Handler<unknown>);
    this.handlers.set(event as string, set);
    return () => set.delete(handler as Handler<unknown>);
  }

  emit<K extends keyof AppEvents>(event: K, payload: AppEvents[K]): void {
    for (const h of [...(this.handlers.get(event as string) ?? [])]) {
      try {
        h(payload);
      } catch (e) {
        console.warn(`[events] handler for ${String(event)} threw`, e);
      }
    }
  }
}
