import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  X, Sparkles, Flame, Star, Eye, Flower, Heart, RotateCcw, BadgeCheck, Crown,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { recordPurchase } from '@/lib/db';
import { skuById, formatPrice } from '@/lib/catalog';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

type TierId = 'plus' | 'spotlight';
type Cycle = 'monthly' | 'yearly';

interface TierDef {
  id: TierId;
  name: string;
  tagline: string;
  perks: { Icon: typeof Sparkles; label: string }[];
  highlight: boolean;
  ring: readonly string[];
}

const TIERS: TierDef[] = [
  {
    id: 'plus',
    name: 'Glow+',
    tagline: 'For the regulars',
    perks: [
      { Icon: Heart, label: 'Unlimited likes' },
      { Icon: Eye, label: 'See who liked you' },
      { Icon: RotateCcw, label: 'Undo swipes' },
      { Icon: Star, label: '5 super likes / month' },
      { Icon: Flame, label: '1 boost / month' },
    ],
    highlight: false,
    ring: [colors.neon500, colors.plum500] as const,
  },
  {
    id: 'spotlight',
    name: 'Spotlight',
    tagline: 'The full ToNighte',
    perks: [
      { Icon: BadgeCheck, label: 'Everything in Glow+' },
      { Icon: Flower, label: '3 roses / month' },
      { Icon: Flame, label: '5 boosts / month' },
      { Icon: Eye, label: '5 peeks / month' },
      { Icon: Star, label: '10 super likes / month' },
      { Icon: Sparkles, label: 'Spotlight at venues' },
    ],
    highlight: true,
    ring: [colors.neon500, '#FF6BA5'] as const,
  },
];

export default function Paywall() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);

  const [cycle, setCycle] = useState<Cycle>('yearly');
  const [tier, setTier] = useState<TierId>('spotlight');
  const [busy, setBusy] = useState(false);

  const sku = skuById(`glow.${tier}.${cycle}`);

  const buy = async () => {
    if (!sku) return;
    setBusy(true);
    try {
      await recordPurchase({ sku: sku.id, amountCents: sku.amount_cents, currency: sku.currency, provider: 'mock' });
      await feedback.match();
      if (me) await updateProfile({});
      Alert.alert("You're glowing ✨", `${TIERS.find((t) => t.id === tier)?.name} is live.`, [
        { text: 'Light it up', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Couldn't subscribe", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer ambient>
      <View className="flex-row items-center justify-between px-4 pt-3 pb-2">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <X color="#fff" size={22} />
        </Pressable>
        <Pressable onPress={() => router.push('/store' as never)}>
          <Text className="text-neon-300 text-sm font-bold">Buy packs</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View className="items-center mt-2">
          <Crown color={colors.neon300} size={48} />
          <Text className="text-white text-4xl font-black tracking-tight text-center mt-3">
            Light up tonight
          </Text>
          <Text className="text-textMuted text-center text-base mt-2 max-w-[300px]">
            Unlock the full ToNighte — instant matches, venue spotlight, roses, and more.
          </Text>
        </View>

        {/* Cycle toggle */}
        <View className="self-center mt-6 flex-row rounded-full p-1" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
          {(['monthly','yearly'] as Cycle[]).map((c) => {
            const active = cycle === c;
            return (
              <Pressable
                key={c}
                onPress={() => setCycle(c)}
                style={{
                  paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999,
                  backgroundColor: active ? colors.neon500 : 'transparent',
                }}
              >
                <Text style={{ color: active ? '#fff' : colors.textMuted, fontWeight: '700', fontSize: 14 }}>
                  {c === 'monthly' ? 'Monthly' : 'Annual · save 50%'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tiers */}
        <View className="mt-6" style={{ gap: 14 }}>
          {TIERS.map((t) => {
            const active = tier === t.id;
            const tierSku = skuById(`glow.${t.id}.${cycle}`);
            return (
              <Pressable
                key={t.id}
                onPress={() => setTier(t.id)}
                style={({ pressed }) => ({ opacity: pressed ? 0.95 : 1 })}
              >
                <View
                  className="rounded-2xl overflow-hidden"
                  style={{
                    backgroundColor: colors.night800,
                    borderWidth: 2,
                    borderColor: active ? colors.neon500 : colors.night600,
                  }}
                >
                  {t.highlight && (
                    <LinearGradient
                      colors={t.ring}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ paddingVertical: 4, alignItems: 'center' }}
                    >
                      <Text className="text-white text-[10px] font-black tracking-widest">MOST POPULAR</Text>
                    </LinearGradient>
                  )}
                  <View className="p-4">
                    <View className="flex-row items-center justify-between">
                      <View>
                        <Text className="text-white text-2xl font-black">{t.name}</Text>
                        <Text className="text-textMuted text-sm">{t.tagline}</Text>
                      </View>
                      <View className="items-end">
                        <Text className="text-white text-2xl font-black">
                          {tierSku ? formatPrice(tierSku) : '—'}
                        </Text>
                        <Text className="text-textDim text-xs">
                          {cycle === 'monthly' ? 'per month' : 'per year'}
                        </Text>
                      </View>
                    </View>

                    <View className="mt-3" style={{ gap: 8 }}>
                      {t.perks.map(({ Icon, label }) => (
                        <View key={label} className="flex-row items-center" style={{ gap: 8 }}>
                          <Icon color={colors.neon300} size={14} />
                          <Text className="text-white text-sm">{label}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* CTA */}
        <Pressable onPress={buy} disabled={busy || !sku} className="mt-5">
          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 999,
              paddingVertical: 16,
              alignItems: 'center',
              opacity: busy ? 0.6 : 1,
              shadowColor: colors.neon500, shadowOpacity: 0.55,
              shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10,
            }}
          >
            <Text className="text-white text-base font-black tracking-wide">
              {busy ? 'Activating…' : sku ? `Start ${sku.label.replace(' Annual','').replace(' Monthly','')}` : 'Choose a tier'}
            </Text>
          </LinearGradient>
        </Pressable>

        <Text className="text-textDim text-[10px] text-center mt-3">
          Auto-renews unless cancelled at least 24h before the period ends. Cancel anytime in your App Store / Play settings.
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}
