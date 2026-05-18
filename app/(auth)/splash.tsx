import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlowingLogo } from '@/components/GlowingLogo';

/**
 * Splash holds for ~1.6s then auto-routes to /login. In production you'd
 * race this against the auth-state hydration so users skip login when they
 * already have a session.
 */
export default function Splash() {
  useEffect(() => {
    const t = setTimeout(() => router.replace('/(auth)/login'), 1600);
    return () => clearTimeout(t);
  }, []);

  return (
    <ScreenContainer ambient>
      <View className="flex-1 items-center justify-center">
        <Animated.View entering={FadeIn.duration(800)}>
          <GlowingLogo size="lg" />
        </Animated.View>
        <Animated.View entering={FadeInUp.delay(600).duration(800)}>
          <Text className="text-neon-200 mt-4 text-sm tracking-[8px] uppercase">
            light up the night
          </Text>
        </Animated.View>
      </View>
    </ScreenContainer>
  );
}
