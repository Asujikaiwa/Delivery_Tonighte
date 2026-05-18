/**
 * Authentication flows — Apple, Google, sign-out.
 *
 * We use Supabase's OAuth methods which delegate to the provider then
 * redirect back via deep link (scheme: `tonighte://`). On native, expo-auth-session
 * handles the system browser flow; on iOS Apple sign-in uses the native
 * AuthenticationServices framework via expo-apple-authentication.
 */

import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Required for expo-auth-session — finalize any redirect when the app foregrounds.
WebBrowser.maybeCompleteAuthSession();

/**
 * Sign in with Apple. Native flow on iOS, web flow on Android.
 * On iOS, Apple returns an identityToken we hand to Supabase directly.
 */
export async function signInWithApple() {
  if (Platform.OS === 'ios') {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!credential.identityToken) {
      throw new Error('Apple sign-in failed (no identityToken).');
    }
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
    });
    if (error) throw error;
    return data;
  }

  // Android / Web — use OAuth redirect
  return signInWithOAuth('apple');
}

/**
 * Sign in with Google. Always goes through the OAuth redirect (there's no
 * "native" Google sign-in via Supabase on iOS — use OAuth for both platforms).
 */
export async function signInWithGoogle() {
  return signInWithOAuth('google');
}

async function signInWithOAuth(provider: 'apple' | 'google') {
  const redirectTo = Linking.createURL('/auth/callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('No OAuth URL returned.');

  // Open the OAuth URL in the system browser, then wait for the redirect
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type === 'success' && result.url) {
    // The redirect URL contains the session in its hash — parse and set it
    const url = new URL(result.url);
    const params = new URLSearchParams(url.hash.replace(/^#/, ''));
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    if (access_token && refresh_token) {
      const { error: setErr } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });
      if (setErr) throw setErr;
    }
  } else if (result.type === 'cancel' || result.type === 'dismiss') {
    throw new Error('Sign-in cancelled.');
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Convenience: get the current authenticated user's id, or null. */
export async function getCurrentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
