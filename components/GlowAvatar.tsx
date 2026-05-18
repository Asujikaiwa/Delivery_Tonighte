import React, { useEffect } from 'react';
import { Image, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors } from '@/constants/theme';

interface GlowAvatarProps {
  uri: string;
  size?: number;
  online?: boolean;
  pulse?: boolean;
}

/**
 * Circular avatar with an optional online "halo". When `pulse` is true the
 * halo breathes (1.0 → 1.18 → 1.0) on a 1.4s loop to draw the eye toward
 * fresh activity without screaming for attention.
 */
export function GlowAvatar({
  uri,
  size = 64,
  online = false,
  pulse = false,
}: GlowAvatarProps) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!pulse) {
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(
      withTiming(1.18, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse, scale]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: pulse ? 0.7 - (scale.value - 1) * 1.5 : 0.7,
  }));

  return (
    <View
      style={{ width: size, height: size }}
      className="items-center justify-center"
    >
      {online && (
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: size + 8,
              height: size + 8,
              borderRadius: (size + 8) / 2,
              backgroundColor: colors.neon500,
            },
            haloStyle,
          ]}
        />
      )}
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: online ? 2 : 1,
          borderColor: online ? colors.neon500 : colors.night600,
        }}
      />
    </View>
  );
}
