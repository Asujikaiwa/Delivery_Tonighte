import React, { useState } from 'react';
import { View, Text, Pressable, Image, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, {
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { ChevronLeft, Camera, BadgeCheck, ShieldCheck } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

type Step = 'intro' | 'scanning' | 'done';

/**
 * Verification flow. Mocked as a 3-step UI:
 *   1. Intro — explain what verification does
 *   2. Scanning — show a "scanning" animation for 2.5s (would be a real
 *      selfie + liveness check in production)
 *   3. Done — flip verified flag, route back
 */
export default function Verification() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [step, setStep] = useState<Step>(me?.verified ? 'done' : 'intro');

  const startScan = () => {
    setStep('scanning');
    setTimeout(() => {
      updateProfile({ verified: true });
      setStep('done');
    }, 2500);
  };

  return (
    <ScreenContainer ambient>
      {/* Header */}
      <View className="flex-row items-center px-4 py-3">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
      </View>

      <View className="flex-1 px-6 items-center justify-center">
        {step === 'intro' && <Intro onStart={startScan} />}
        {step === 'scanning' && <Scanning />}
        {step === 'done' && <Done onContinue={() => router.back()} />}
      </View>
    </ScreenContainer>
  );
}

// ─── Step screens ────────────────────────────────────────────────────

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(400)} className="items-center w-full">
      <View
        className="w-24 h-24 rounded-full items-center justify-center mb-6"
        style={{
          backgroundColor: colors.electric500 + '20',
          borderWidth: 2,
          borderColor: colors.electric500,
        }}
      >
        <ShieldCheck color={colors.electric500} size={42} />
      </View>

      <Text className="text-white text-3xl font-black text-center">Verify yourself</Text>
      <Text className="text-textMuted text-sm text-center mt-3 leading-5 max-w-[300px]">
        Take a quick selfie. Our system checks your face against your profile photos.
        Verified profiles get more matches and trust.
      </Text>

      <View
        className="mt-8 w-full rounded-2xl p-4"
        style={{
          backgroundColor: colors.night800,
          borderWidth: 1,
          borderColor: colors.night600,
        }}
      >
        <Bullet>Takes about 30 seconds</Bullet>
        <Bullet>Selfie is never shown to other users</Bullet>
        <Bullet>Auto-deleted within 7 days</Bullet>
      </View>

      <Pressable onPress={onStart} className="mt-8 w-full">
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 999,
            paddingVertical: 16,
            alignItems: 'center',
            shadowColor: colors.neon500,
            shadowOpacity: 0.6,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 0 },
            elevation: 8,
          }}
        >
          <View className="flex-row items-center">
            <Camera color="#fff" size={18} style={{ marginRight: 8 }} />
            <Text className="text-white font-bold text-base tracking-wider">
              Start verification
            </Text>
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

function Scanning() {
  const pulse = useSharedValue(0);
  React.useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.9 + pulse.value * 0.2 }],
    opacity: 0.4 + pulse.value * 0.5,
  }));

  return (
    <Animated.View entering={FadeIn.duration(400)} className="items-center">
      <View className="w-44 h-44 items-center justify-center">
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 176,
              height: 176,
              borderRadius: 88,
              backgroundColor: colors.electric500,
            },
            ringStyle,
          ]}
        />
        <Image
          source={{
            uri:
              'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
          }}
          style={{
            width: 144,
            height: 144,
            borderRadius: 72,
            borderWidth: 3,
            borderColor: colors.electric500,
          }}
        />
      </View>

      <Text className="text-white text-2xl font-black text-center mt-6">
        Verifying…
      </Text>
      <Text className="text-textMuted text-sm text-center mt-2 max-w-[260px]">
        Hold still — we're comparing your face to your photos.
      </Text>
    </Animated.View>
  );
}

function Done({ onContinue }: { onContinue: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(400)} className="items-center w-full">
      <View
        className="w-24 h-24 rounded-full items-center justify-center mb-6"
        style={{
          backgroundColor: colors.electric500,
          shadowColor: colors.electric500,
          shadowOpacity: 0.7,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 0 },
          elevation: 12,
        }}
      >
        <BadgeCheck color="#fff" size={50} />
      </View>

      <Text className="text-white text-3xl font-black text-center">You're verified</Text>
      <Text className="text-textMuted text-sm text-center mt-3 leading-5 max-w-[280px]">
        A blue checkmark now shows on your card. Profiles with this badge match 60% more often.
      </Text>

      <Pressable onPress={onContinue} className="mt-8 w-full">
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 999,
            paddingVertical: 16,
            alignItems: 'center',
            shadowColor: colors.neon500,
            shadowOpacity: 0.6,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 0 },
            elevation: 8,
          }}
        >
          <Text className="text-white font-bold text-base tracking-wider">Done</Text>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-row items-center py-1">
      <View
        className="w-1.5 h-1.5 rounded-full mr-3"
        style={{ backgroundColor: colors.electric500 }}
      />
      <Text className="text-white/80 text-sm">{children}</Text>
    </View>
  );
}
