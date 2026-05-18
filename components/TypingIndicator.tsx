import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { colors } from '@/constants/theme';

/**
 * Three-dot typing bubble. Each dot bounces on a stagger so the cluster
 * reads as "wave" rather than three independent dots.
 */
export function TypingIndicator() {
  return (
    <View className="self-start max-w-[78%]">
      <View
        className="bg-night-700 px-4 py-3 border border-night-600 flex-row items-center"
        style={{ borderRadius: 18, borderBottomLeftRadius: 4 }}
      >
        <Dot delay={0} />
        <Dot delay={150} />
        <Dot delay={300} />
      </View>
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);

  useEffect(() => {
    y.value = withDelay(
      delay,
      withRepeat(
        withTiming(-4, { duration: 400, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      ),
    );
  }, [delay, y]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: 7,
          height: 7,
          borderRadius: 3.5,
          backgroundColor: colors.textMuted,
          marginHorizontal: 2,
        },
        style,
      ]}
    />
  );
}
