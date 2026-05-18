import React, { useEffect } from 'react';
import { View, Text, Modal, Image, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  FadeIn,
  ZoomIn,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { Candidate } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

interface MatchModalProps {
  visible: boolean;
  candidate: Candidate | null;
  matchId: string | null;
  onClose: () => void;
}

const MY_PHOTO = 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400';

/**
 * Full-screen "It's a match!" celebration. Two avatars converge from the
 * sides, a neon halo pulses behind them, and the CTAs spring up. The user
 * can either jump straight into chat or keep swiping.
 */
export function MatchModal({ visible, candidate, matchId, onClose }: MatchModalProps) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [visible, pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + pulse.value * 0.4,
    transform: [{ scale: 0.95 + pulse.value * 0.15 }],
  }));

  if (!candidate) return null;

  const openChat = () => {
    onClose();
    if (matchId) router.push(`/chat/${matchId}`);
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(300)}
        style={{ flex: 1, backgroundColor: 'rgba(7,7,11,0.92)' }}
      >
        <LinearGradient
          colors={gradients.ambient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.8 }}
        />

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
          <Animated.View entering={ZoomIn.duration(500)}>
            <Text
              style={{
                color: '#fff',
                fontSize: 44,
                fontWeight: '900',
                letterSpacing: 1,
                textShadowColor: colors.neon500,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 20,
              }}
            >
              It's a match!
            </Text>
          </Animated.View>

          <Text className="text-neon-200 mt-2 tracking-widest text-sm uppercase">
            you both lit up
          </Text>

          {/* Avatars + halo */}
          <View
            style={{
              marginTop: 48,
              width: 280,
              height: 180,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  width: 220,
                  height: 220,
                  borderRadius: 110,
                  backgroundColor: colors.neon500,
                },
                haloStyle,
              ]}
            />
            <Image
              source={{ uri: MY_PHOTO }}
              style={{
                position: 'absolute',
                left: 30,
                width: 130,
                height: 130,
                borderRadius: 65,
                borderWidth: 3,
                borderColor: colors.neon500,
              }}
            />
            <Image
              source={{ uri: candidate.photo }}
              style={{
                position: 'absolute',
                right: 30,
                width: 130,
                height: 130,
                borderRadius: 65,
                borderWidth: 3,
                borderColor: colors.neon500,
              }}
            />
          </View>

          <View style={{ width: '100%', marginTop: 56, gap: 12 }}>
            <Pressable onPress={openChat}>
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 999, paddingVertical: 16, alignItems: 'center' }}
              >
                <Text className="text-white font-bold text-base tracking-wider">
                  Say hi to {candidate.name}
                </Text>
              </LinearGradient>
            </Pressable>

            <Pressable onPress={onClose} className="py-4 items-center">
              <Text className="text-white/70 font-semibold text-sm tracking-wide">
                Keep swiping
              </Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </Modal>
  );
}
