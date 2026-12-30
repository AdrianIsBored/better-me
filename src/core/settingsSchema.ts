/**
 * Settings schemas: a module lists its fields and the Settings screen is
 * generated from them. Values are stored as JSON in the `settings` table.
 */
interface Base<K extends string> {
  key: K;
  label: string;
  help?: string;
  /** Heading to group this field under. Fields of one section must follow each other. */
  section?: string;
  /** Hide this field unless another field has a given value. */
  visibleIf?: { key: string; equals: SettingValue };
}

export type SettingField<K extends string = string> =
  | (Base<K> & { type: 'number'; default: number; min?: number; max?: number; step?: number; unit?: string })
  | (Base<K> & { type: 'boolean'; default: boolean })
  | (Base<K> & { type: 'time'; default: string })
  | (Base<K> & { type: 'text'; default: string })
  | (Base<K> & { type: 'select'; default: string; options: { label: string; value: string }[] });

export type SettingValue = number | boolean | string;

export type SettingsValues = Record<string, SettingValue>;

export function defaultsOf(fields: SettingField[]): SettingsValues {
  return Object.fromEntries(fields.map((f) => [f.key, f.default]));
}

/** Coerces a stored value to the field's type, falling back to the default. */
export function coerce(field: SettingField, raw: unknown): SettingValue {
  switch (field.type) {
    case 'number': {
      const n = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(n)) return field.default;
      const lo = field.min ?? -Infinity;
      const hi = field.max ?? Infinity;
      return Math.min(hi, Math.max(lo, n));
    }
    case 'boolean':
      return typeof raw === 'boolean' ? raw : field.default;
    case 'time':
      return typeof raw === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : field.default;
    case 'select':
      return typeof raw === 'string' && field.options.some((o) => o.value === raw) ? raw : field.default;
    case 'text':
      return typeof raw === 'string' ? raw : field.default;
  }
}
