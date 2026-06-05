import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence, Easing,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ScanFace, BadgeCheck, ShieldCheck } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { markSelfVerified } from '@/lib/db';
import { useAppStore } from '@/store/useAppStore';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

type Step = 'intro' | 'scanning' | 'done';

/**
 * Selfie verification — mock flow (real flow uses Microblink / Veriff).
 * 3-step: explain → 2.5s scanning animation → mark verified + back.
 */
export default function Selfie() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [step, setStep] = useState<Step>(me?.verified_selfie ? 'done' : 'intro');
  const pulse = useSharedValue(0.6);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.6, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      ), -1, false,
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 0.92 + pulse.value * 0.16 }],
  }));

  const run = async () => {
    setStep('scanning');
    setTimeout(async () => {
      try {
        await markSelfVerified();
        await updateProfile({});
        feedback.match();
        setStep('done');
      } catch (e) {
        Alert.alert("Couldn't verify", e instanceof Error ? e.message : String(e));
        setStep('intro');
      }
    }, 2500);
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white text-base font-bold flex-1 text-center">Verify</Text>
        <View className="w-10" />
      </View>

      <View className="flex-1 px-6 items-center justify-center" style={{ gap: 20 }}>
        <Animated.View style={[{
          width: 160, height: 160, borderRadius: 80,
          borderWidth: 2, borderColor: colors.neon500,
          backgroundColor: colors.night800,
          alignItems: 'center', justifyContent: 'center',
          shadowColor: colors.neon500, shadowOpacity: 0.6,
          shadowRadius: 28, shadowOffset: { width: 0, height: 0 }, elevation: 14,
        }, pulseStyle]}
        >
          {step === 'done' ? (
            <BadgeCheck color={colors.neon300} size={72} />
          ) : (
            <ScanFace color={colors.neon300} size={72} />
          )}
        </Animated.View>

        {step === 'intro' && (
          <>
            <Text className="text-white text-2xl font-black text-center">Get the blue check</Text>
            <Text className="text-textMuted text-center text-base leading-6 max-w-[290px]">
              Take a quick selfie so we can confirm you're a real person. Verified profiles get more matches and stand out at venues.
            </Text>
            <Pressable onPress={run} className="w-full mt-4">
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 999, paddingVertical: 14, alignItems: 'center' }}
              >
                <Text className="text-white font-black tracking-wide">Start verification</Text>
              </LinearGradient>
            </Pressable>
            <View className="flex-row items-center mt-2" style={{ gap: 6 }}>
              <ShieldCheck color={colors.textDim} size={12} />
              <Text className="text-textDim text-[11px]">Your selfie isn't shown on your profile</Text>
            </View>
          </>
        )}

        {step === 'scanning' && (
          <>
            <Text className="text-white text-xl font-black text-center">Scanning…</Text>
            <Text className="text-textMuted text-center text-base">Hold still, keep the light even.</Text>
          </>
        )}

        {step === 'done' && (
          <>
            <Text className="text-white text-2xl font-black text-center">You're verified ✨</Text>
            <Text className="text-textMuted text-center text-base">
              The blue check is live on your profile.
            </Text>
            <Pressable onPress={() => router.back()} className="w-full mt-4">
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 999, paddingVertical: 14, alignItems: 'center' }}
              >
                <Text className="text-white font-black tracking-wide">Done</Text>
              </LinearGradient>
            </Pressable>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}
