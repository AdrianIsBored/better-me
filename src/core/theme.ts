import { useColorScheme } from 'react-native';

/** Calm, minimal palette that follows the system light/dark setting. */
const light = {
  background: '#F4F5F7',
  card: '#FFFFFF',
  cardPressed: '#EEF0F3',
  text: '#16181D',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  separator: '#E5E7EB',
  accent: '#4F7DF3',
  accentSoft: '#E8EEFE',
  success: '#2FA36B',
  danger: '#D9534F',
  track: '#ECEEF2',
};

const dark: typeof light = {
  background: '#0E0F12',
  card: '#1A1C21',
  cardPressed: '#23262D',
  text: '#F3F4F6',
  textSecondary: '#A1A6B0',
  textTertiary: '#6B7280',
  separator: '#2A2D34',
  accent: '#7B9CFF',
  accentSoft: '#1F2740',
  success: '#43C083',
  danger: '#F07470',
  track: '#2A2D34',
};

export type Theme = typeof light & { dark: boolean };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? { ...dark, dark: true } : { ...light, dark: false };
}
