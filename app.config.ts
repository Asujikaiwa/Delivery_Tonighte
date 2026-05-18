import 'dotenv/config';
import type { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Expo dynamic config. Reads env vars from `.env` and exposes the
 * non-secret ones to the app via `Constants.expoConfig.extra`.
 *
 * The Supabase anon key is safe to ship in the client — it only grants
 * access to what RLS policies allow. Service-role keys MUST NEVER be
 * exposed; keep those on the server only.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'ToNighte',
  slug: 'tonighte',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'tonighte',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0D0D12',
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.tonighte.app',
    usesAppleSignIn: true,
  },
  android: {
    package: 'com.tonighte.app',
  },
  web: { bundler: 'metro' },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-apple-authentication',
    [
      'expo-image-picker',
      {
        photosPermission:
          'ToNighte needs access to your photos so you can add them to your profile.',
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  },
});
