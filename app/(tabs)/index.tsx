import React, { useState } from 'react';
import { View, Text, Pressable, Dimensions, Alert } from 'react-native';
import { X, Heart, Star, RotateCcw, SlidersHorizontal, Zap } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { SwipeCard } from '@/components/SwipeCard';
import { MatchModal } from '@/components/MatchModal';
import { GlowingLogo } from '@/components/GlowingLogo';
import { FiltersSheet } from '@/components/FiltersSheet';
import { BoostBanner } from '@/components/BoostBanner';
import { useAppStore, useDeckCandidates, Candidate } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;

/**
 * Discover tab — the swipe deck. Now wired to:
 *   • Super Like (★)  — gated by quota
 *   • Undo (↶)        — premium-only
 *   • Filters         — bottom sheet
 *   • Boost           — 30-min visibility kick (also premium)
 *
 * Visible candidates come from `useDeckCandidates()` so filters are
 * respected without re-deriving here.
 */
export default function Discover() {
  const visibleCandidates = useDeckCandidates();
  const likeCandidate = useAppStore((s) => s.likeCandidate);
  const passCandidate = useAppStore((s) => s.passCandidate);
  const superLikeCandidate = useAppStore((s) => s.superLikeCandidate);
  const undoLastSwipe = useAppStore((s) => s.undoLastSwipe);
  const startBoost = useAppStore((s) => s.startBoost);
  const isPremium = useAppStore((s) => s.me?.is_premium ?? false);
  const superLikesRemaining = useAppStore((s) => s.me?.super_likes_remaining ?? 0);
  const undosRemaining = useAppStore((s) => s.me?.undos_remaining ?? 0);
  const historyLength = useAppStore((s) => s.history.length);
  const boostUntilStr = useAppStore((s) => s.me?.boost_until ?? null);
  const boostUntil = boostUntilStr ? Date.parse(boostUntilStr) : null;

  const [matchedWith, setMatchedWith] = useState<Candidate | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const handleLike = async (id: string) => {
    const c = visibleCandidates.find((x) => x.id === id) ?? null;
    const match = await likeCandidate(id);
    if (match && c) {
      setMatchedWith(c);
      setMatchId(match.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handlePass = (id: string) => {
    passCandidate(id).catch(() => {});
  };

  const handleSuperLike = async (id: string) => {
    if (superLikesRemaining <= 0) {
      Alert.alert(
        'Out of Super Likes',
        isPremium
          ? "You've used your daily 5. They reset at midnight."
          : 'Free users get 1 Super Like / day. Glow members get 5.',
        isPremium
          ? [{ text: 'OK' }]
          : [
              { text: 'Maybe later', style: 'cancel' },
              { text: 'Get Glow', onPress: () => router.push('/paywall') },
            ],
      );
      return;
    }
    const c = visibleCandidates.find((x) => x.id === id) ?? null;
    const match = await superLikeCandidate(id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    if (match && c) {
      setMatchedWith(c);
      setMatchId(match.id);
    }
  };

  const handleUndo = async () => {
    if (!isPremium) {
      Alert.alert(
        'Undo is a Glow perk',
        'Get ToNighte Glow to take back your last swipe (and a lot more).',
        [
          { text: 'Maybe later', style: 'cancel' },
          { text: 'See Glow', onPress: () => router.push('/paywall') },
        ],
      );
      return;
    }
    if (undosRemaining <= 0) {
      Alert.alert("You're out of undos for today.", 'Resets at midnight.');
      return;
    }
    if (historyLength === 0) {
      Alert.alert('Nothing to undo yet.');
      return;
    }
    await undoLastSwipe();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleBoost = async () => {
    if (!isPremium) {
      Alert.alert(
        'Boost is a Glow perk',
        'Get ToNighte Glow to push your profile to the top of the deck for 30 minutes.',
        [
          { text: 'Maybe later', style: 'cancel' },
          { text: 'See Glow', onPress: () => router.push('/paywall') },
        ],
      );
      return;
    }
    if (boostUntil && boostUntil > Date.now()) {
      Alert.alert('Boost already running', 'Wait for the current boost to finish.');
      return;
    }
    await startBoost(30);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const visibleCards = visibleCandidates.slice(0, 3);
  const topCardId = visibleCards[0]?.id;
  const boostActive = !!boostUntil && boostUntil > Date.now();

  return (
    <ScreenContainer ambient>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <Pressable onPress={handleBoost} hitSlop={8}>
          <Zap
            color={boostActive ? colors.neon500 : isPremium ? colors.neon300 : colors.textDim}
            size={22}
            fill={boostActive ? colors.neon500 : 'transparent'}
          />
        </Pressable>
        <GlowingLogo size="sm" />
        <Pressable onPress={() => setFiltersOpen(true)} hitSlop={8}>
          <SlidersHorizontal color={colors.neon300} size={22} />
        </Pressable>
      </View>

      <BoostBanner />

      {/* Deck */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {visibleCards.length === 0 ? (
          <EmptyDeck />
        ) : (
          visibleCards
            .map((c, idx) => ({ candidate: c, idx }))
            .reverse()
            .map(({ candidate, idx }) => (
              <SwipeCard
                key={candidate.id}
                candidate={candidate}
                index={idx}
                onSwipeRight={handleLike}
                onSwipeLeft={handlePass}
              />
            ))
        )}
      </View>

      {/* Action bar */}
      <View className="flex-row items-center justify-center gap-4 pb-6">
        <ActionButton
          onPress={handleUndo}
          color={colors.warning}
          disabled={historyLength === 0 && isPremium}
        >
          <RotateCcw color={colors.warning} size={20} strokeWidth={2.5} />
        </ActionButton>

        <ActionButton
          onPress={() => topCardId && handlePass(topCardId)}
          color={colors.electric500}
          glow="electric"
        >
          <X color={colors.electric500} size={28} strokeWidth={3} />
        </ActionButton>

        <ActionButton
          onPress={() => topCardId && handleLike(topCardId)}
          color={colors.neon500}
          glow="neon"
          size={72}
          filled
        >
          <Heart color="#fff" size={32} fill="#fff" />
        </ActionButton>

        <ActionButton
          onPress={() => topCardId && handleSuperLike(topCardId)}
          color={colors.warning}
        >
          <Star color={colors.warning} size={22} strokeWidth={2.5} />
          {superLikesRemaining > 0 && (
            <View
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full items-center justify-center"
              style={{ backgroundColor: colors.warning }}
            >
              <Text className="text-night-900 text-[10px] font-black">
                {superLikesRemaining}
              </Text>
            </View>
          )}
        </ActionButton>

        <ActionButton onPress={() => {}} color={colors.textDim} disabled>
          <View style={{ width: 20, height: 20 }} />
        </ActionButton>
      </View>

      <FiltersSheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} />

      <MatchModal
        visible={matchedWith !== null}
        candidate={matchedWith}
        matchId={matchId}
        onClose={() => {
          setMatchedWith(null);
          setMatchId(null);
        }}
      />
    </ScreenContainer>
  );
}

// ─── Subcomponents ───────────────────────────────────────────────────

function ActionButton({
  children,
  color,
  glow,
  size = 52,
  filled = false,
  disabled = false,
  onPress,
}: {
  children: React.ReactNode;
  color: string;
  glow?: 'neon' | 'electric';
  size?: number;
  filled?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const glowColor =
    glow === 'neon' ? colors.neon500 : glow === 'electric' ? colors.electric500 : color;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? color : colors.night800,
        borderWidth: filled ? 0 : 2,
        borderColor: color + '90',
        opacity: disabled ? 0.4 : 1,
        shadowColor: glowColor,
        shadowOpacity: disabled ? 0 : pressed ? 0.9 : 0.5,
        shadowRadius: pressed ? 24 : 14,
        shadowOffset: { width: 0, height: 0 },
        elevation: disabled ? 0 : 8,
        transform: [{ scale: pressed && !disabled ? 0.93 : 1 }],
      })}
    >
      {children}
    </Pressable>
  );
}

function EmptyDeck() {
  return (
    <View style={{ width: SCREEN_WIDTH - 80 }} className="items-center">
      <Text className="text-white text-2xl font-bold text-center">
        That's everyone nearby
      </Text>
      <Text className="text-textMuted text-sm text-center mt-2 leading-5">
        Try widening your filters — or come back after sundown when the city refreshes.
      </Text>
    </View>
  );
}
