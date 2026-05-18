import React, { useState } from 'react';
import { View, Text, Alert, Platform } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Apple, Phone } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlowingLogo } from '@/components/GlowingLogo';
import { NeonButton } from '@/components/NeonButton';
import { signInWithApple, signInWithGoogle } from '@/lib/auth';

/**
 * OAuth login. After a successful sign-in Supabase auth state flips, the
 * root layout's `useAuthSession()` re-evaluates, and `app/index.tsx` re-routes
 * the user into the tabs. We just kick off the OAuth flow here.
 *
 * Phone auth is intentionally phase-3b — requires Twilio.
 */
export default function Login() {
  const [busy, setBusy] = useState<null | 'apple' | 'google'>(null);

  const handle = async (provider: 'apple' | 'google') => {
    try {
      setBusy(provider);
      if (provider === 'apple') await signInWithApple();
      else await signInWithGoogle();
      // Successful sign-in triggers an auth state change. The router will
      // observe it and redirect — nothing more to do here.
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Sign-in failed.';
      if (!/cancel/i.test(msg)) Alert.alert("Couldn't sign in", msg);
    } finally {
      setBusy(null);
    }
  };

  const handlePhone = () => {
    Alert.alert(
      'Phone sign-in — coming soon',
      'Phone OTP lands in our next update (Phase 3b). For now, use Apple or Google.',
    );
  };

  return (
    <ScreenContainer ambient>
      <View className="flex-1 px-6 pb-10">
        <View className="flex-1 items-center justify-center">
          <GlowingLogo size="lg" />
          <Text className="text-white/80 text-center mt-6 text-base leading-6 max-w-[280px]">
            Tonight is full of strangers worth meeting.
          </Text>
        </View>

        <Animated.View entering={FadeInDown.delay(200).duration(700)} className="gap-3">
          {Platform.OS === 'ios' && (
            <NeonButton
              label={busy === 'apple' ? 'Signing in…' : 'Continue with Apple'}
              icon={<Apple color="#fff" size={18} style={{ marginRight: 10 }} />}
              onPress={() => handle('apple')}
              loading={busy === 'apple'}
              disabled={!!busy}
            />
          )}

          <NeonButton
            label={busy === 'google' ? 'Signing in…' : 'Continue with Google'}
            variant={Platform.OS === 'ios' ? 'outline' : 'primary'}
            onPress={() => handle('google')}
            loading={busy === 'google'}
            disabled={!!busy}
          />

          <NeonButton
            label="Continue with phone"
            variant="outline"
            icon={<Phone color="#FF5CB0" size={18} style={{ marginRight: 10 }} />}
            onPress={handlePhone}
            disabled={!!busy}
          />

          <Text className="text-center text-xs text-night-600 mt-4 tracking-wide">
            By continuing you agree to our Terms & Privacy.
          </Text>
        </Animated.View>
      </View>
    </ScreenContainer>
  );
}
