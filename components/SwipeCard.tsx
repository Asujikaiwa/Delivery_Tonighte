import React from 'react';
import { Image, Text, View, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MapPin } from 'lucide-react-native';
import { Candidate } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.28;

interface SwipeCardProps {
  candidate: Candidate;
  /** Card stack index — 0 is the topmost, interactive card. */
  index: number;
  onSwipeRight: (id: string) => void;
  onSwipeLeft: (id: string) => void;
}

/**
 * A single swipeable profile card.
 *
 * Gesture model: a Pan gesture drives a `translateX` shared value. Rotation,
 * the "LIKE" / "PASS" badge opacities, and the neon halo are all derived
 * from that one value, so the whole card feels physically coupled to the
 * user's finger. On release, we either spring back to center or fling off
 * screen before notifying the parent (so the next card is already in place
 * when the animation finishes).
 *
 * Cards beneath the top of the stack get a small scale + offset so the
 * stack reads as depth rather than a flat list.
 */
export function SwipeCard({ candidate, index, onSwipeRight, onSwipeLeft }: SwipeCardProps) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isTop = index === 0;

  const fling = (direction: 1 | -1) => {
    translateX.value = withSpring(
      direction * SCREEN_WIDTH * 1.5,
      { damping: 18, stiffness: 120 },
      (finished) => {
        if (!finished) return;
        if (direction === 1) runOnJS(onSwipeRight)(candidate.id);
        else runOnJS(onSwipeLeft)(candidate.id);
      },
    );
  };

  const pan = Gesture.Pan()
    .enabled(isTop)
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY * 0.4; // dampen vertical drift
    })
    .onEnd(() => {
      if (translateX.value > SWIPE_THRESHOLD) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
        fling(1);
      } else if (translateX.value < -SWIPE_THRESHOLD) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
        fling(-1);
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 200 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 200 });
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
      [-12, 0, 12],
      Extrapolation.CLAMP,
    );

    // Cards behind the top card peek out with a slight scale + Y offset.
    const stackScale = isTop ? 1 : 1 - index * 0.04;
    const stackOffsetY = isTop ? 0 : index * 10;

    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value + stackOffsetY },
        { rotate: `${rotate}deg` },
        { scale: stackScale },
      ],
    };
  });

  const glowStyle = useAnimatedStyle(() => {
    // Pink halo grows as user swipes right.
    const glow = interpolate(
      translateX.value,
      [0, SWIPE_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return {
      shadowOpacity: 0.4 + glow * 0.5,
      shadowRadius: 12 + glow * 28,
    };
  });

  const likeBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [40, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
    transform: [{ rotate: '-18deg' }],
  }));

  const passBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, -40], [1, 0], Extrapolation.CLAMP),
    transform: [{ rotate: '18deg' }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: SCREEN_WIDTH - 32,
            aspectRatio: 0.72,
            borderRadius: 28,
            shadowColor: colors.neon500,
            shadowOffset: { width: 0, height: 0 },
            // base elevation/shadow; glowStyle layers on top for the top card
            shadowOpacity: 0.4,
            shadowRadius: 12,
            elevation: 12,
            zIndex: 100 - index,
          },
          cardStyle,
          isTop && glowStyle,
        ]}
      >
        <View style={{ flex: 1, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.night700 }}>
          <Image
            source={{ uri: candidate.photo }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />

          {/* Bottom gradient so the text stays legible */}
          <LinearGradient
            colors={['transparent', 'rgba(7,7,11,0.95)']}
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '55%' }}
          />

          {/* LIKE / PASS stamps */}
          <Animated.View
            style={[
              {
                position: 'absolute',
                top: 36,
                right: 24,
                borderWidth: 4,
                borderColor: colors.neon500,
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 10,
              },
              likeBadgeStyle,
            ]}
          >
            <Text style={{ color: colors.neon500, fontWeight: '900', fontSize: 28, letterSpacing: 2 }}>
              LIGHT UP
            </Text>
          </Animated.View>

          <Animated.View
            style={[
              {
                position: 'absolute',
                top: 36,
                left: 24,
                borderWidth: 4,
                borderColor: colors.electric500,
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 10,
              },
              passBadgeStyle,
            ]}
          >
            <Text style={{ color: colors.electric500, fontWeight: '900', fontSize: 28, letterSpacing: 2 }}>
              PASS
            </Text>
          </Animated.View>

          {/* Profile metadata */}
          <View style={{ position: 'absolute', bottom: 24, left: 24, right: 24 }}>
            <View className="flex-row items-end gap-2">
              <Text className="text-white text-3xl font-black tracking-tight">
                {candidate.name}
              </Text>
              <Text className="text-white/80 text-2xl font-bold">
                {candidate.age}
              </Text>
            </View>

            <View className="flex-row items-center mt-2">
              <MapPin color={colors.neon300} size={14} />
              <Text className="text-neon-200 text-xs ml-1 tracking-wide">
                {candidate.distanceKm.toFixed(1)} km away
              </Text>
            </View>

            <Text className="text-white/90 text-sm mt-3 leading-5" numberOfLines={2}>
              {candidate.bio}
            </Text>

            <View className="flex-row flex-wrap gap-2 mt-3">
              {candidate.tags.map((tag) => (
                <View
                  key={tag}
                  className="px-3 py-1 rounded-full border border-neon-500/40 bg-neon-500/10"
                >
                  <Text className="text-neon-200 text-xs font-semibold">{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
