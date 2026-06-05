import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, Image } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronLeft, Flower, Flame, Star, Eye, Sparkles, ShoppingBag, Crown,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { recordPurchase } from '@/lib/db';
import { feedback } from '@/lib/feedback';
import { SKUS, formatPrice, type SkuCategory, type Sku } from '@/lib/catalog';
import { colors, gradients } from '@/constants/theme';

const CATEGORIES: { id: SkuCategory; label: string; Icon: typeof Flower; tint: string; desc: string }[] = [
  { id: 'roses',       label: 'Roses',       Icon: Flower,   tint: '#FF5CB0', desc: 'Land at the top of someone\'s queue.' },
  { id: 'spotlight',   label: 'Spotlight',   Icon: Sparkles, tint: '#FF107A', desc: 'Glow on top of the venue carousel.' },
  { id: 'boosts',      label: 'Boosts',      Icon: Flame,    tint: '#FFB400', desc: '10× more profile views for 30 min.' },
  { id: 'super_likes', label: 'Super Likes', Icon: Star,     tint: '#00E5FF', desc: 'Tell someone they stood out.' },
  { id: 'peeks',       label: 'Peeks',       Icon: Eye,      tint: '#9D00FF', desc: 'See who\'s at a venue before checking in.' },
];

/**
 * Consumables shop — packs the user can buy a la carte without committing
 * to a subscription. Buying calls `record_purchase` which is the mock
 * post-receipt-validation path; in production this is wrapped by an Edge
 * Function that verifies the App Store / Play receipt first.
 */
export default function Store() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [busySku, setBusySku] = useState<string | null>(null);

  const buy = async (sku: Sku) => {
    setBusySku(sku.id);
    try {
      // In production: kick off IAP flow via react-native-iap first,
      // then server validates receipt, then this RPC.
      await recordPurchase({ sku: sku.id, amountCents: sku.amount_cents, currency: sku.currency, provider: 'mock' });
      await feedback.match();
      // Pull fresh profile so balances refresh.
      if (me) await updateProfile({});
      Alert.alert('Purchase complete', `${sku.label} added.`);
    } catch (e) {
      Alert.alert("Couldn't purchase", e instanceof Error ? e.message : String(e));
    } finally {
      setBusySku(null);
    }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <View className="flex-1 flex-row items-center" style={{ gap: 8 }}>
          <ShoppingBag color={colors.neon300} size={18} />
          <Text className="text-white text-base font-bold">Shop</Text>
        </View>
        <Pressable onPress={() => router.push('/paywall' as never)}>
          <Crown color={colors.neon300} size={20} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 22, paddingBottom: 40 }}>
        {/* Balances strip */}
        <View
          className="rounded-2xl p-4 flex-row justify-between"
          style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
        >
          <Balance Icon={Flower}   label="Roses"  value={me?.roses_remaining ?? 0}        tint="#FF5CB0" />
          <Balance Icon={Flame}    label="Boosts" value={me?.boosts_remaining ?? 0}       tint="#FFB400" />
          <Balance Icon={Star}     label="Supers" value={me?.super_likes_remaining ?? 0}  tint="#00E5FF" />
          <Balance Icon={Eye}      label="Peeks"  value={me?.peeks_remaining ?? 0}        tint="#9D00FF" />
        </View>

        {CATEGORIES.map((cat) => {
          const items = SKUS.filter((s) => s.category === cat.id);
          if (items.length === 0) return null;
          return (
            <View key={cat.id}>
              <View className="flex-row items-center mb-2" style={{ gap: 8 }}>
                <cat.Icon color={cat.tint} size={18} />
                <View className="flex-1">
                  <Text className="text-white text-base font-black">{cat.label}</Text>
                  <Text className="text-textMuted text-xs">{cat.desc}</Text>
                </View>
              </View>
              <View style={{ gap: 8 }}>
                {items.map((sku) => (
                  <PackRow
                    key={sku.id}
                    sku={sku}
                    tint={cat.tint}
                    busy={busySku === sku.id}
                    onPress={() => buy(sku)}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </ScreenContainer>
  );
}

function Balance({ Icon, label, value, tint }: { Icon: typeof Flower; label: string; value: number; tint: string }) {
  return (
    <View className="items-center" style={{ gap: 2 }}>
      <Icon color={tint} size={16} />
      <Text className="text-white text-lg font-black">{value}</Text>
      <Text className="text-textMuted text-[10px] tracking-widest uppercase">{label}</Text>
    </View>
  );
}

function PackRow({ sku, tint, busy, onPress }: { sku: Sku; tint: string; busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => ({
        opacity: busy ? 0.6 : pressed ? 0.85 : 1,
        backgroundColor: colors.night800,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: sku.bestValue ? colors.neon500 + '99' : sku.popular ? tint + '99' : colors.night600,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
      })}
    >
      <View className="flex-1">
        <View className="flex-row items-center" style={{ gap: 6 }}>
          <Text className="text-white text-base font-bold">{sku.label}</Text>
          {sku.bestValue && <Tag color={colors.neon300} label="BEST VALUE" />}
          {sku.popular && !sku.bestValue && <Tag color={tint} label="POPULAR" />}
        </View>
        <Text className="text-textMuted text-xs mt-0.5">{sku.description}</Text>
      </View>
      <View className="px-3 py-2 rounded-full" style={{ backgroundColor: tint + '22', borderWidth: 1, borderColor: tint + '88' }}>
        <Text className="text-white text-sm font-black">{busy ? '…' : formatPrice(sku)}</Text>
      </View>
    </Pressable>
  );
}

function Tag({ color, label }: { color: string; label: string }) {
  return (
    <View className="px-1.5 py-0.5 rounded" style={{ backgroundColor: color + '22', borderWidth: 1, borderColor: color }}>
      <Text className="text-[9px] font-black tracking-widest" style={{ color }}>{label}</Text>
    </View>
  );
}
