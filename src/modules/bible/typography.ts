import { Platform } from 'react-native';

/** Built-in serif for reading text. */
export const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
