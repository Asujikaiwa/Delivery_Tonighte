import React, { useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, EyeOff, ShieldCheck } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { startIncognito, stopIncognito, recordPurchase } from '@/lib/db';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

export default function Incognito() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [busy, setBusy] = useState(false);

  const activeUntil = me?.incognito_until ? new Date(me.incognito_until) : null;
  const active = !!activeUntil && activeUntil.getTime() > Date.now();

  const toggle = async () => {
    setBusy(true);
    try {
      if (active) {
        await stopIncognito();
      } else {
        // Charge first, then enable.
        await recordPurchase({ sku: 'incognito.1day', amountCents: 599, provider: 'mock' });
        await startIncognito(1);
        feedback.bump();
      }
      await updateProfile({});
    } catch (e) {
      Alert.alert("Couldn't update", e instanceof Error ? e.message : String(e));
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
        <Text className="text-white text-base font-bold flex-1 text-center">Incognito</Text>
        <View className="w-10" />
      </View>

      <View className="flex-1 px-6 items-center justify-center" style={{ gap: 18 }}>
        <View
          className="w-28 h-28 rounded-full items-center justify-center"
          style={{
            backgroundColor: colors.night800,
            borderWidth: 2,
            borderColor: active ? colors.neon500 : colors.night600,
            shadowColor: active ? colors.neon500 : 'transparent',
            shadowOpacity: 0.55, shadowRadius: 24, shadowOffset: { width: 0, height: 0 }, elevation: 12,
          }}
        >
          <EyeOff color={active ? colors.neon300 : colors.textMuted} size={50} />
        </View>

        <Text className="text-white text-2xl font-black text-center">
          {active ? 'Incognito on' : 'Hide from everyone'}
        </Text>
        <Text className="text-textMuted text-center text-base leading-6 max-w-[300px]">
          {active && activeUntil
            ? `You won't show up in anyone's deck. Active until ${activeUntil.toLocaleString()}.`
            : "Browse and like profiles without appearing in anyone's deck. Only people you like can see you. $5.99 for 24 hours."}
        </Text>

        <View className="flex-row items-center" style={{ gap: 6 }}>
          <ShieldCheck color={colors.textDim} size={12} />
          <Text className="text-textDim text-[11px]">You can still match if you like someone first</Text>
        </View>

        <Pressable onPress={toggle} disabled={busy} className="w-full mt-2">
          <LinearGradient
            colors={active ? ['#2A2A3A', '#1F1F2B'] : gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 999, paddingVertical: 14, alignItems: 'center',
              opacity: busy ? 0.6 : 1,
              borderWidth: active ? 1 : 0, borderColor: colors.night600,
              shadowColor: colors.neon500, shadowOpacity: active ? 0 : 0.5,
              shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: active ? 0 : 8,
            }}
          >
            <Text className="text-white font-black tracking-wide">
              {busy ? '…' : active ? 'Turn off Incognito' : 'Go Incognito · $5.99 / 24h'}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
