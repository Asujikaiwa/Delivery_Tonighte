import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Zap } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

/**
 * Top banner that appears when a boost is active. Shows MM:SS countdown,
 * pulses a soft electric glow on the lightning bolt. Renders null (no
 * layout taken) when no boost is active.
 */
export function BoostBanner() {
  const boostUntilStr = useAppStore((s) => s.me?.boost_until ?? null);
  const boostUntil = boostUntilStr ? Date.parse(boostUntilStr) : null;
  const [now, setNow] = useState(Date.now());

  // Tick once a second only while a boost is active — no timer when off.
  useEffect(() => {
    if (!boostUntil || boostUntil <= Date.now()) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [boostUntil]);

  const pulse = useSharedValue(0.6);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse]);

  const boltStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (!boostUntil || boostUntil <= now) return null;

  const secondsLeft = Math.max(0, Math.floor((boostUntil - now) / 1000));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <View
      className="mx-4 mb-2 rounded-full px-4 py-2 flex-row items-center justify-center"
      style={{
        backgroundColor: '#FF107A22',
        borderWidth: 1,
        borderColor: colors.neon500 + '88',
        shadowColor: colors.neon500,
        shadowOpacity: 0.5,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
        elevation: 6,
      }}
    >
      <Animated.View style={boltStyle}>
        <Zap color={colors.neon300} size={14} fill={colors.neon500} />
      </Animated.View>
      <Text className="text-neon-200 font-bold text-xs ml-2 tracking-widest">
        BOOST ACTIVE
      </Text>
      <Text className="text-white font-bold text-xs ml-3">
        {mm}:{ss}
      </Text>
    </View>
  );
}
