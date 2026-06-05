import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Gift, Crown, Sparkles } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { giftSubscription } from '@/lib/db';
import { skuById, formatPrice } from '@/lib/catalog';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

const GIFT_SKUS = [
  'glow.plus.monthly',
  'glow.plus.yearly',
  'glow.spotlight.monthly',
  'glow.spotlight.yearly',
] as const;

export default function GiftScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const match = useAppStore((s) => s.matches.find((m) => m.id === matchId));
  const [picked, setPicked] = useState<string>('glow.spotlight.monthly');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const sku = skuById(picked);

  const send = async () => {
    if (!match || !sku) return;
    setBusy(true);
    try {
      await giftSubscription({
        receiverId: match.candidateId,
        sku: sku.id,
        amountCents: sku.amount_cents,
        message: message.trim(),
      });
      feedback.match();
      Alert.alert('Gift sent 🎁', `${match.name} now has ${sku.label}.`, [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Couldn't send gift", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white text-base font-bold flex-1 text-center">Gift Glow</Text>
        <View className="w-10" />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 32 }}>
          <View className="items-center mt-2">
            <Gift color={colors.neon300} size={48} />
            <Text className="text-white text-2xl font-black mt-3 text-center">
              Gift {match?.name ?? 'them'} a subscription
            </Text>
            <Text className="text-textMuted text-center text-sm mt-1 max-w-[300px]">
              They'll get the perks instantly with a note from you. Big match energy.
            </Text>
          </View>

          <View style={{ gap: 10 }}>
            {GIFT_SKUS.map((id) => {
              const s = skuById(id);
              if (!s) return null;
              const active = picked === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setPicked(id)}
                  className="rounded-2xl p-4 flex-row items-center"
                  style={{
                    backgroundColor: colors.night800,
                    borderWidth: 2,
                    borderColor: active ? colors.neon500 : colors.night600,
                    gap: 12,
                  }}
                >
                  {id.includes('spotlight') ? (
                    <Sparkles color={colors.neon300} size={22} />
                  ) : (
                    <Crown color={colors.neon300} size={22} />
                  )}
                  <View className="flex-1">
                    <Text className="text-white font-bold text-base">{s.label}</Text>
                    <Text className="text-textMuted text-xs mt-0.5">{s.description}</Text>
                  </View>
                  <Text className="text-white font-black text-base">{formatPrice(s)}</Text>
                </Pressable>
              );
            })}
          </View>

          <View>
            <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">
              Note (optional)
            </Text>
            <View className="rounded-2xl p-3" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Saw you and thought you'd glow with this."
                placeholderTextColor={colors.textDim}
                multiline
                maxLength={280}
                style={{ color: '#fff', fontSize: 15, minHeight: 60 }}
              />
              <Text className="text-textDim text-xs text-right">{message.length}/280</Text>
            </View>
          </View>

          <Pressable onPress={send} disabled={busy} className="mt-2">
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 999, paddingVertical: 16, alignItems: 'center',
                opacity: busy ? 0.6 : 1,
                shadowColor: colors.neon500, shadowOpacity: 0.55,
                shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10,
              }}
            >
              <Text className="text-white font-black tracking-wide">
                {busy ? 'Sending…' : `Send gift · ${sku ? formatPrice(sku) : '—'}`}
              </Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
