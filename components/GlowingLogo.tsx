import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { colors } from '@/constants/theme';

interface GlowingLogoProps {
  size?: 'sm' | 'lg';
}

/**
 * The brand wordmark. The outer halo breathes on a slow loop so the
 * splash screen feels alive without being twitchy. We layer two text
 * elements (blurred shadow + crisp foreground) because true text-shadow
 * blur on iOS via RN is limited — this gives us a controllable glow.
 */
export function GlowingLogo({ size = 'lg' }: GlowingLogoProps) {
  const glow = useSharedValue(0.5);

  useEffect(() => {
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.5, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [glow]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 0.9 + glow.value * 0.15 }],
  }));

  const fontSize = size === 'lg' ? 56 : 32;

  return (
    <View className="items-center justify-center">
      {/* halo */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: fontSize * 6,
            height: fontSize * 2.4,
            borderRadius: fontSize,
            backgroundColor: colors.neon500,
            opacity: 0.35,
          },
          haloStyle,
        ]}
      />

      {/* blurred shadow layer */}
      <Text
        style={{
          position: 'absolute',
          fontSize,
          fontWeight: '900',
          color: colors.neon500,
          letterSpacing: 2,
          textShadowColor: colors.neon500,
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: 24,
        }}
      >
        ToNighte
      </Text>

      {/* crisp foreground */}
      <Text
        style={{
          fontSize,
          fontWeight: '900',
          color: '#fff',
          letterSpacing: 2,
          textShadowColor: colors.neon500,
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: 10,
        }}
      >
        ToNighte
      </Text>
    </View>
  );
}
