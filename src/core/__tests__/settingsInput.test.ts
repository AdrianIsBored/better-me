import type { SettingField } from '@/core/settingsSchema';
import { parseSetting } from '@/core/ui/settingsInput';

const number: SettingField = { key: 'n', type: 'number', label: 'N', default: 5, min: 1, max: 10 };
const time: SettingField = { key: 't', type: 'time', label: 'T', default: '08:00' };

it('accepts numbers, with a comma too, and keeps them in range', () => {
  expect(parseSetting(number, '2,5')).toBe(2.5);
  expect(parseSetting(number, '99')).toBe(10);
  expect(parseSetting(number, '0')).toBe(1);
});

it('rejects empty or invalid numbers', () => {
  for (const text of ['', ' ', 'abc', '1.2.3']) expect(parseSetting(number, text)).toBeNull();
});

it('tidies times and rejects impossible ones', () => {
  expect(parseSetting(time, '7:30')).toBe('07:30');
  expect(parseSetting(time, '2215')).toBe('22:15');
  for (const text of ['', '7', '24:00', '12:60']) expect(parseSetting(time, text)).toBeNull();
});
