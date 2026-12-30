import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Two variants of the app can be installed side by side:
 *  - release:     "Better Me"     com.betterme.app      (your everyday app)
 *  - development: "Better Me Dev" com.betterme.app.dev  (loads code from your PC over Wi-Fi)
 *
 * The variant is picked with the APP_VARIANT env var (the GitHub workflow sets it).
 *
 * ⚠️ NEVER change these bundle identifiers: a free Apple ID can only register
 * 10 app IDs per 7 days, and each variant + its widget extension uses some.
 */
const IS_DEV = process.env.APP_VARIANT === 'development';

const BUNDLE_ID = IS_DEV ? 'com.betterme.app.dev' : 'com.betterme.app';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Better Me Dev' : 'Better Me',
  slug: 'better-me',
  version: '0.3.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: IS_DEV ? 'betterme-dev' : 'betterme',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    icon: './assets/expo.icon',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F7F8FA',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
        dark: { backgroundColor: '#0E0F12' },
      },
    ],
    'expo-sqlite',
    [
      'expo-notifications',
      {
        // Remote (push) notifications need a paid Apple account. We only use
        // local notifications, so keep the aps-environment entitlement out.
        enableRemoteNotifications: false,
      },
    ],
    [
      'expo-widgets',
      {
        // Defaults derive from BUNDLE_ID:
        //   extension: <BUNDLE_ID>.ExpoWidgetsTarget
        //   app group: group.<BUNDLE_ID>
        widgets: [
          {
            name: 'DailyProgress',
            displayName: 'Today',
            description: 'Your daily goals at a glance.',
            ios: {
              supportedFamilies: [
                'systemSmall',
                'systemMedium',
                'accessoryCircular',
                'accessoryRectangular',
                'accessoryInline',
              ],
              // Lets the widget render before the app has ever been opened.
              initialLayout: './src/widgets/DailyProgressWidget.tsx',
            },
          },
          {
            name: 'VerseOfTheDay',
            displayName: 'Verse of the day',
            description: 'A Bible verse each day.',
            ios: {
              supportedFamilies: ['systemSmall', 'systemMedium', 'accessoryRectangular', 'accessoryInline'],
              initialLayout: './src/widgets/VerseWidget.tsx',
            },
          },
        ],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    variant: IS_DEV ? 'development' : 'release',
  },
});
