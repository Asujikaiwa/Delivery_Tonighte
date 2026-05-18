import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { X, Zap, Eye, RotateCcw, Star, Infinity as InfinityIcon, BadgeCheck } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlowingLogo } from '@/components/GlowingLogo';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

type TierId = '1m' | '6m' | '12m';

interface Tier {
  id: TierId;
  name: string;
  pricePerMonth: number; // USD-ish, mock
  totalPrice: number;
  badge?: string;
  monthsBilled: number;
}

const TIERS: Tier[] = [
  { id: '12m', name: '12 months', pricePerMonth: 7.99, totalPrice: 95.88, badge: 'BEST VALUE', monthsBilled: 12 },
  { id: '6m',  name: '6 months',  pricePerMonth: 11.99, totalPrice: 71.94, badge: 'POPULAR',   monthsBilled: 6 },
  { id: '1m',  name: '1 month',   pricePerMonth: 19.99, totalPrice: 19.99, monthsBilled: 1 },
];

const PERKS = [
  { icon: Eye,         title: 'See who liked you',     blurb: 'No more guessing — open the door.' },
  { icon: Star,        title: '5 Super Likes / day',   blurb: 'Cut through the noise instantly.' },
  { icon: RotateCcw,   title: 'Undo any swipe',        blurb: '3 take-backs per day for those whoops moments.' },
  { icon: Zap,         title: 'Boost weekly',          blurb: 'Top of the deck for 30 min every Friday.' },
  { icon: InfinityIcon, title: 'Unlimited swipes',     blurb: 'Never hit a daily cap.' },
  { icon: BadgeCheck,  title: 'Glow verified badge',   blurb: 'Trust signal — stand out in the deck.' },
];

/**
 * Paywall — the hero monetization surface. Three pricing tiers with a
 * recommended option pre-selected. Tapping Subscribe flips the user to
 * premium in the store (mock until payments are wired via RevenueCat or
 * App Store / Play Billing).
 */
export default function Paywall() {
  const setPremium = useAppStore((s) => s.setPremium);
  const [picked, setPicked] = useState<TierId>('12m');

  const handleSubscribe = () => {
    // TODO: kick off real purchase flow (RevenueCat, etc.)
    setPremium(true).catch(() => {});
    Alert.alert(
      "You're lit. ✨",
      'ToNighte Glow active. Enjoy.',
      [{ text: 'OK', onPress: () => router.back() }],
    );
  };

  return (
    <ScreenContainer ambient edgeToEdge>
      {/* Close */}
      <Pressable
        onPress={() => router.back()}
        hitSlop={10}
        className="absolute top-12 right-4 z-10 w-10 h-10 rounded-full bg-night-900/80 items-center justify-center"
      >
        <X color="#fff" size={20} strokeWidth={2.5} />
      </Pressable>

      <ScrollView
        contentContainerStyle={{ paddingTop: 60, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <Animated.View entering={FadeIn.duration(500)} className="items-center px-6">
          <GlowingLogo size="sm" />
          <View
            className="mt-3 px-3 py-1 rounded-full"
            style={{
              backgroundColor: colors.neon500 + '22',
              borderWidth: 1,
              borderColor: colors.neon500,
            }}
          >
            <Text className="text-neon-200 font-black tracking-widest text-[10px]">
              GLOW
            </Text>
          </View>

          <Text className="text-white text-3xl font-black text-center mt-5 leading-9">
            Outshine{'\n'}the night
          </Text>
          <Text className="text-textMuted text-sm text-center mt-2 max-w-[280px] leading-5">
            Cut through the algorithm. Get more matches, see who's into you,
            and run the deck on your terms.
          </Text>
        </Animated.View>

        {/* Perks */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(500)}
          className="mt-7 mx-5 rounded-3xl p-5"
          style={{
            backgroundColor: colors.night800,
            borderWidth: 1,
            borderColor: colors.night600,
          }}
        >
          {PERKS.map((p, i) => (
            <View key={p.title} className={`flex-row items-start ${i !== 0 ? 'mt-4' : ''}`}>
              <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3"
                style={{
                  backgroundColor: colors.neon500 + '22',
                  borderWidth: 1,
                  borderColor: colors.neon500 + '60',
                }}
              >
                <p.icon color={colors.neon300} size={16} />
              </View>
              <View className="flex-1">
                <Text className="text-white font-bold text-sm">{p.title}</Text>
                <Text className="text-textMuted text-xs mt-0.5 leading-4">
                  {p.blurb}
                </Text>
              </View>
            </View>
          ))}
        </Animated.View>

        {/* Pricing */}
        <Animated.View entering={FadeInUp.delay(350).duration(500)} className="mt-7 px-5">
          <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-3">
            Pick your plan
          </Text>
          {TIERS.map((t) => (
            <TierCard
              key={t.id}
              tier={t}
              selected={picked === t.id}
              onPress={() => setPicked(t.id)}
            />
          ))}
        </Animated.View>

        {/* CTA */}
        <Animated.View entering={FadeInUp.delay(500).duration(500)} className="mt-6 px-5">
          <Pressable onPress={handleSubscribe}>
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 999,
                paddingVertical: 16,
                alignItems: 'center',
                shadowColor: colors.neon500,
                shadowOpacity: 0.7,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 0 },
                elevation: 12,
              }}
            >
              <Text className="text-white font-bold text-base tracking-wider">
                Continue — {priceLabel(picked)}
              </Text>
            </LinearGradient>
          </Pressable>

          <Text className="text-textDim text-[11px] text-center mt-3 leading-4">
            Cancel anytime. Subscription auto-renews unless turned off in your
            account settings. By continuing you agree to our Terms & Privacy.
          </Text>
        </Animated.View>
      </ScrollView>
    </ScreenContainer>
  );
}

function priceLabel(id: TierId) {
  const t = TIERS.find((x) => x.id === id);
  if (!t) return '';
  return `$${t.totalPrice.toFixed(2)} / ${t.monthsBilled === 1 ? 'mo' : `${t.monthsBilled}mo`}`;
}

function TierCard({
  tier,
  selected,
  onPress,
}: {
  tier: Tier;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`relative mb-2.5 rounded-2xl p-4 flex-row items-center ${
        selected ? 'border-2 border-neon-500' : 'border border-night-600'
      }`}
      style={{
        backgroundColor: selected ? colors.neon500 + '15' : colors.night800,
        shadowColor: selected ? colors.neon500 : 'transparent',
        shadowOpacity: selected ? 0.5 : 0,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 0 },
        elevation: selected ? 6 : 0,
      }}
    >
      {/* Radio */}
      <View
        className={`w-5 h-5 rounded-full border-2 mr-3 items-center justify-center ${
          selected ? 'border-neon-500' : 'border-night-600'
        }`}
      >
        {selected && (
          <View
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: colors.neon500 }}
          />
        )}
      </View>

      <View className="flex-1">
        <Text className={`font-bold text-base ${selected ? 'text-white' : 'text-white/80'}`}>
          {tier.name}
        </Text>
        <Text className="text-textMuted text-xs mt-0.5">
          ${tier.pricePerMonth.toFixed(2)} / month
        </Text>
      </View>

      <View className="items-end">
        <Text className="text-white font-black text-base">
          ${tier.totalPrice.toFixed(2)}
        </Text>
        {tier.badge && (
          <View
            className="mt-1 px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: tier.id === '12m' ? colors.neon500 : colors.warning,
            }}
          >
            <Text className="text-night-900 text-[9px] font-black tracking-widest">
              {tier.badge}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
