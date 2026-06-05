import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Coffee, Wine, Sparkles, Heart } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { sendTip } from '@/lib/db';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

const PRESETS = [
  { label: 'Coffee',  cents:  300, Icon: Coffee },
  { label: 'Drink',   cents:  800, Icon: Wine },
  { label: 'Dinner',  cents: 2500, Icon: Heart },
  { label: 'Bottle',  cents: 5000, Icon: Sparkles },
];

/**
 * Send a small cash tip to a match. Real flow needs Stripe Connect or
 * platform-equivalent payouts to receivers — `send_tip` just records the
 * intent for now and you'd plug payment processing on top.
 */
export default function TipScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const match = useAppStore((s) => s.matches.find((m) => m.id === matchId));

  const [cents, setCents] = useState(800);
  const [customStr, setCustomStr] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const amount = customStr
      ? Math.round(parseFloat(customStr || '0') * 100)
      : cents;
    if (!match || amount < 100 || amount > 50000) {
      Alert.alert('Choose an amount', '$1 minimum, $500 maximum.');
      return;
    }
    setBusy(true);
    try {
      await sendTip({
        receiverId: match.candidateId,
        amountCents: amount,
        matchId,
        message: message.trim(),
      });
      feedback.match();
      Alert.alert('Tip sent 💌', `${match.name} got $${(amount / 100).toFixed(2)} from you.`, [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert("Couldn't send tip", e instanceof Error ? e.message : String(e));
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
        <Text className="text-white text-base font-bold flex-1 text-center">Tip</Text>
        <View className="w-10" />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 32 }}>
          <View className="items-center mt-2">
            <Heart color={colors.neon300} size={48} />
            <Text className="text-white text-2xl font-black mt-3 text-center">
              Show {match?.name ?? 'them'} some love
            </Text>
            <Text className="text-textMuted text-center text-sm mt-1 max-w-[300px]">
              Tips go straight to them. $1 minimum, $500 max.
            </Text>
          </View>

          <View className="flex-row flex-wrap" style={{ gap: 10 }}>
            {PRESETS.map((p) => {
              const active = !customStr && cents === p.cents;
              return (
                <Pressable
                  key={p.label}
                  onPress={() => { setCustomStr(''); setCents(p.cents); }}
                  className="rounded-2xl items-center justify-center"
                  style={{
                    width: '47%',
                    aspectRatio: 1.5,
                    backgroundColor: active ? colors.neon500 + '22' : colors.night800,
                    borderWidth: 2,
                    borderColor: active ? colors.neon500 : colors.night600,
                  }}
                >
                  <p.Icon color={active ? colors.neon300 : colors.textMuted} size={26} />
                  <Text className="text-white font-bold mt-2">{p.label}</Text>
                  <Text className="text-neon-300 text-sm font-black mt-0.5">${(p.cents / 100).toFixed(0)}</Text>
                </Pressable>
              );
            })}
          </View>

          <View>
            <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">
              Or custom amount
            </Text>
            <View className="rounded-2xl px-4 py-3 flex-row items-center" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600, gap: 8 }}>
              <Text className="text-white text-xl font-black">$</Text>
              <TextInput
                value={customStr}
                onChangeText={setCustomStr}
                placeholder="0.00"
                placeholderTextColor={colors.textDim}
                keyboardType="decimal-pad"
                style={{ color: '#fff', fontSize: 20, fontWeight: '800', flex: 1 }}
              />
            </View>
          </View>

          <View>
            <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">
              Note (optional)
            </Text>
            <View className="rounded-2xl p-3" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Drinks on me tonight 🥂"
                placeholderTextColor={colors.textDim}
                multiline
                maxLength={280}
                style={{ color: '#fff', fontSize: 15, minHeight: 50 }}
              />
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
                shadowColor: colors.neon500, shadowOpacity: 0.5,
                shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8,
              }}
            >
              <Text className="text-white font-black tracking-wide">
                {busy ? 'Sending…' : `Send · $${(customStr ? parseFloat(customStr || '0') : cents / 100).toFixed(2)}`}
              </Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
