import type { SettingField, SettingValue } from '../settingsSchema';

/** What typed text means for a field, or null if it is not a valid value. Numbers are kept inside the field's range. */
export function parseSetting(field: SettingField, text: string): SettingValue | null {
  switch (field.type) {
    case 'number': {
      const n = Number(text.replace(',', '.'));
      if (!text.trim() || !Number.isFinite(n)) return null;
      return Math.min(field.max ?? Infinity, Math.max(field.min ?? -Infinity, n));
    }
    case 'time': {
      const m = text.trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
      if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
      return `${m[1].padStart(2, '0')}:${m[2]}`;
    }
    default:
      return text;
  }
}
