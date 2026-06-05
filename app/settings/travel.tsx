import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Plane, X } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { startTravelMode, stopTravelMode, recordPurchase } from '@/lib/db';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

const CITIES = [
  { name: 'Bangkok',    lat: 13.7563, lng: 100.5018 },
  { name: 'Tokyo',      lat: 35.6762, lng: 139.6503 },
  { name: 'Seoul',      lat: 37.5665, lng: 126.9780 },
  { name: 'New York',   lat: 40.7128, lng: -74.0060 },
  { name: 'Los Angeles',lat: 34.0522, lng: -118.2437 },
  { name: 'London',     lat: 51.5074, lng:   -0.1278 },
  { name: 'Paris',      lat: 48.8566, lng:    2.3522 },
  { name: 'Berlin',     lat: 52.5200, lng:   13.4050 },
  { name: 'Hong Kong',  lat: 22.3193, lng: 114.1694 },
  { name: 'Singapore',  lat:  1.3521, lng: 103.8198 },
];

export default function TravelMode() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [busy, setBusy] = useState(false);

  const activeUntil = me?.travel_mode_until ? new Date(me.travel_mode_until) : null;
  const active = !!activeUntil && activeUntil.getTime() > Date.now();

  const go = async (lat: number, lng: number, label: string) => {
    setBusy(true);
    try {
      if (!active) {
        // Charge for a 1-day pass before activating.
        await recordPurchase({ sku: 'travel.1day', amountCents: 599, provider: 'mock' });
      }
      await startTravelMode({ lat, lng, days: 1 });
      await updateProfile({});
      feedback.bump();
      Alert.alert('Travel Mode on ✈️', `You're now swiping in ${label} for 24 hours.`);
    } catch (e) {
      Alert.alert("Couldn't activate", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      await stopTravelMode();
      await updateProfile({});
    } catch (e) {
      Alert.alert("Couldn't stop", e instanceof Error ? e.message : String(e));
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
        <Text className="text-white text-base font-bold flex-1 text-center">Travel Mode</Text>
        <View className="w-10" />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View className="items-center mt-2">
          <Plane color={colors.neon300} size={48} />
          <Text className="text-white text-xl font-black text-center mt-3">
            Swipe in any city
          </Text>
          <Text className="text-textMuted text-center text-sm mt-1 max-w-[300px]">
            Pick a city — you'll be visible to people there for the next 24 hours. $5.99 per day pass.
          </Text>
        </View>

        {active && activeUntil && (
          <View className="rounded-2xl p-4 flex-row items-center" style={{ backgroundColor: colors.neon500 + '22', borderWidth: 1, borderColor: colors.neon500 }}>
            <View className="flex-1">
              <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">Active</Text>
              <Text className="text-white text-base font-bold mt-0.5">
                Travelling until {activeUntil.toLocaleString()}
              </Text>
            </View>
            <Pressable onPress={stop} hitSlop={8} disabled={busy}>
              <X color="#fff" size={20} />
            </Pressable>
          </View>
        )}

        <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mt-2 px-1">Choose a city</Text>
        <View style={{ gap: 8 }}>
          {CITIES.map((c) => (
            <Pressable
              key={c.name}
              onPress={() => go(c.lat, c.lng, c.name)}
              disabled={busy}
              style={({ pressed }) => ({
                opacity: busy ? 0.6 : pressed ? 0.85 : 1,
                backgroundColor: colors.night800,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.night600,
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
              })}
            >
              <Text className="text-white font-bold text-base flex-1">{c.name}</Text>
              {!active && (
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}
                >
                  <Text className="text-white text-xs font-black">$5.99 / 24h</Text>
                </LinearGradient>
              )}
              {active && (
                <Text className="text-textMuted text-xs">Tap to switch</Text>
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
