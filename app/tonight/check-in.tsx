import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Image, ActivityIndicator, Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Sparkles, X } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { fetchVenueByQr } from '@/lib/db';
import type { VenueByQrRpcRow } from '@/lib/database.types';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

/**
 * QR check-in confirmation. Reached via the deep link
 *   `tonighte://venue/check-in?token=<qr_token>`
 * which expo-router maps to `app/tonight/check-in.tsx`.
 *
 * Flow:
 *   1. Resolve the token → venue preview via `get_venue_by_qr` RPC
 *   2. Show "Check in at [Venue]?" with cover + name + address
 *   3. On confirm → call `check_in_by_qr` (no GPS needed — the QR being
 *      scanned is itself proof of presence at the venue)
 *   4. On success → bounce to the Tonight tab where the carousel is live
 */
export default function QrCheckIn() {
  const params = useLocalSearchParams<{ token?: string }>();
  const token = params.token ?? '';

  const checkInByQr = useAppStore((s) => s.checkInByQr);

  const [venue, setVenue] = useState<VenueByQrRpcRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const v = await fetchVenueByQr(token);
        setVenue(v);
      } catch (e) {
        Alert.alert("Couldn't read this QR", e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const handleConfirm = async () => {
    if (!venue) return;
    setBusy(true);
    try {
      await checkInByQr(token);
      router.replace('/(tabs)/tonight' as never);
    } catch (e) {
      Alert.alert("Couldn't check in", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.neon500} size="large" />
        </View>
      </ScreenContainer>
    );
  }

  if (!venue) {
    return (
      <ScreenContainer>
        <View className="flex-1 px-8 items-center justify-center">
          <X color={colors.danger} size={56} />
          <Text className="text-white text-xl font-black mt-4 text-center">
            Invalid QR code
          </Text>
          <Text className="text-textMuted text-center mt-2">
            This venue may have changed its code, or the QR was scanned incorrectly.
          </Text>
          <Pressable
            onPress={() => router.replace('/(tabs)/tonight' as never)}
            className="mt-6 px-6 py-3 rounded-full"
            style={{ backgroundColor: colors.night700, borderWidth: 1, borderColor: colors.night600 }}
          >
            <Text className="text-white font-bold">Back to Tonight</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View className="flex-1 px-6 pt-12">
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          className="w-10 h-10 rounded-full items-center justify-center"
          style={{ backgroundColor: colors.night800 }}
        >
          <X color="#fff" size={20} />
        </Pressable>

        <View className="flex-1 items-center justify-center" style={{ gap: 20 }}>
          {venue.cover_photo_url && (
            <Image
              source={{ uri: venue.cover_photo_url }}
              style={{ width: 220, height: 220, borderRadius: 28 }}
            />
          )}

          <View className="items-center" style={{ gap: 6 }}>
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <Sparkles color={colors.neon300} size={14} />
              <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
                Check in at
              </Text>
            </View>
            <Text className="text-white text-3xl font-black text-center">{venue.name}</Text>
            <View className="flex-row items-center" style={{ gap: 4 }}>
              <MapPin color={colors.textMuted} size={13} />
              <Text className="text-textMuted text-sm text-center">{venue.address}</Text>
            </View>
          </View>

          <Text className="text-textMuted text-sm text-center px-4">
            You'll be visible to other ToNighte users at {venue.name} for the next 4 hours.
            Check out anytime.
          </Text>
        </View>

        <View style={{ paddingBottom: 24 }}>
          <Pressable
            onPress={handleConfirm}
            disabled={busy}
            style={({ pressed }) => ({ opacity: busy ? 0.6 : pressed ? 0.85 : 1 })}
          >
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 999,
                paddingVertical: 16,
                alignItems: 'center',
                shadowColor: colors.neon500,
                shadowOpacity: 0.55,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 0 },
                elevation: 8,
              }}
            >
              <Text className="text-white text-base font-black tracking-wide">
                {busy ? 'Checking in…' : 'Light me up tonight'}
              </Text>
            </LinearGradient>
          </Pressable>

          <Pressable onPress={() => router.back()} className="mt-3 py-3 items-center">
            <Text className="text-textMuted text-sm">Not now</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}
