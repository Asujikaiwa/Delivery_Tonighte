import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import type { Database } from './database.types';

/**
 * Supabase client singleton.
 *
 * Auth session persists in AsyncStorage so users stay signed in across app
 * restarts. The URL-polyfill is required by supabase-js for fetch in RN.
 *
 * Env vars come from app.config.ts (Expo). Never hardcode the anon key in
 * source — `.env` files only.
 */

const url = Constants.expoConfig?.extra?.supabaseUrl as string | undefined;
const anonKey = Constants.expoConfig?.extra?.supabaseAnonKey as string | undefined;

if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    '[supabase] Missing SUPABASE_URL or SUPABASE_ANON_KEY. ' +
      'Copy .env.example → .env and fill in your project values.',
  );
}

export const supabase = createClient<Database>(
  url ?? 'http://invalid.local',
  anonKey ?? 'invalid',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // RN — there's no URL bar to inspect
    },
    realtime: {
      params: { eventsPerSecond: 10 },
    },
  },
);
