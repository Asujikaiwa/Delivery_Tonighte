import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  MapPin, Users, LogOut, QrCode, Sparkles, Wine, Music, Hand, Map,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlowAvatar } from '@/components/GlowAvatar';
import { MoodChips } from '@/components/MoodChips';
import { useAppStore, VenueSummary } from '@/store/useAppStore';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

/**
 * Tonight tab — venue check-in + "who else is here right now" carousel.
 *
 * Flow:
 *   1. Ask for location permission → fetch device GPS
 *   2. If not checked in → show ranked list of nearby venues + active count
 *   3. Tap "Check in" → call check_in_venue RPC (server verifies within 150m)
 *   4. Once checked in → switch to "Tonight at [Venue]" carousel of people
 *      at the same venue. Tap a face → opens Discover with that person on top.
 *   5. QR shortcut for partnered venues (camera scans `tonighte://venue/check-in?token=...`)
 */
export default function Tonight() {
  const currentVenue = useAppStore((s) => s.currentVenue);
  const nearbyVenues = useAppStore((s) => s.nearbyVenues);
  const tonightCandidates = useAppStore((s) => s.tonightCandidates);
  const refreshNearbyVenues = useAppStore((s) => s.refreshNearbyVenues);
  const refreshTonightDeck = useAppStore((s) => s.refreshTonightDeck);
  const checkInVenue = useAppStore((s) => s.checkInVenue);
  const checkOutVenue = useAppStore((s) => s.checkOutVenue);
  const myMood = useAppStore((s) => s.myMood);
  const setMyMood = useAppStore((s) => s.setMyMood);
  const incomingWaves = useAppStore((s) => s.incomingWaves);
  const refreshIncomingWaves = useAppStore((s) => s.refreshIncomingWaves);
  const sendWaveAction = useAppStore((s) => s.sendWave);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyVenueId, setBusyVenueId] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const fetchAll = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }
      setPermissionDenied(false);
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      setCoords({ lat, lng });
      await refreshNearbyVenues(lat, lng);
      if (currentVenue) await refreshTonightDeck();
    } catch (e) {
      if (!silent) Alert.alert("Couldn't get location", e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (currentVenue) refreshIncomingWaves().catch(() => {});
  }, [currentVenue, refreshIncomingWaves]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll(true);
  };

  // ── Permission denied ─────────────────────────────────────────────
  if (permissionDenied) {
    return (
      <ScreenContainer>
        <View className="flex-1 px-6 items-center justify-center">
          <MapPin color={colors.neon500} size={56} />
          <Text className="text-white text-xl font-black mt-4 text-center">
            Location is off
          </Text>
          <Text className="text-textMuted text-center mt-2">
            Tonight needs your location to find bars near you and check you in.
            We never share your exact spot with other users — only the venue.
          </Text>
          <Pressable
            onPress={() => fetchAll()}
            className="mt-6 px-6 py-3 rounded-full"
            style={{ backgroundColor: colors.neon500 }}
          >
            <Text className="text-white font-bold">Allow location</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/tonight/scan' as never)}
            className="mt-4 flex-row items-center"
          >
            <QrCode color={colors.electric500} size={18} />
            <Text className="text-electric-500 font-semibold ml-2">
              Or scan the QR at the bar
            </Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  // ── Loading ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <ScreenContainer>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.neon500} size="large" />
          <Text className="text-textMuted mt-3">Finding venues near you…</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.neon500}
          />
        }
      >
        {/* Header */}
        <View className="px-5 pt-4 pb-2 flex-row items-center justify-between">
          <View>
            <Text className="text-white text-3xl font-black tracking-tight">Tonight</Text>
            <Text className="text-textMuted text-sm mt-1">
              {currentVenue ? `Checked in at ${currentVenue.name}` : 'Pick a spot to light up'}
            </Text>
          </View>
          <View className="flex-row" style={{ gap: 8 }}>
            <Pressable onPress={() => router.push('/tonight/map' as never)} hitSlop={8}>
              <View
                className="w-11 h-11 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
              >
                <Map color={colors.neon300} size={20} />
              </View>
            </Pressable>
            <Pressable onPress={() => router.push('/tonight/waves' as never)} hitSlop={8}>
              <View
                className="w-11 h-11 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: incomingWaves.some(w => !w.readAt) ? colors.neon500 : colors.night600 }}
              >
                <Hand color={colors.neon300} size={20} />
                {incomingWaves.filter(w => !w.readAt).length > 0 && (
                  <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: colors.neon500, alignItems: 'center', justifyContent: 'center' }}>
                    <Text className="text-white text-[10px] font-black">{incomingWaves.filter(w => !w.readAt).length}</Text>
                  </View>
                )}
              </View>
            </Pressable>
          <Pressable onPress={() => router.push('/tonight/scan' as never)} hitSlop={8}>
            <View
              className="w-11 h-11 rounded-full items-center justify-center"
              style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
            >
              <QrCode color={colors.electric500} size={20} />
            </View>
          </Pressable>
          </View>
        </View>

        {/* Currently checked in */}
        {currentVenue && (
          <View className="mx-5 mt-4">
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 20,
                padding: 18,
                shadowColor: colors.neon500,
                shadowOpacity: 0.5,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 0 },
                elevation: 8,
              }}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="text-white text-xs font-bold tracking-widest uppercase opacity-80">
                    You're here
                  </Text>
                  <Text className="text-white text-2xl font-black mt-1">{currentVenue.name}</Text>
                  <Text className="text-white opacity-80 text-sm mt-1">
                    until {formatUntil(currentVenue.checkedInUntil)}
                  </Text>
                </View>
                <Pressable
                  onPress={async () => {
                    try {
                      await checkOutVenue();
                    } catch (e) {
                      Alert.alert("Couldn't check out", e instanceof Error ? e.message : String(e));
                    }
                  }}
                  className="ml-3 w-11 h-11 rounded-full items-center justify-center"
                  style={{ backgroundColor: 'rgba(0,0,0,0.3)' }}
                  hitSlop={8}
                >
                  <LogOut color="#fff" size={18} />
                </Pressable>
              </View>
            </LinearGradient>

            {/* Tonight carousel */}
            <View className="mt-6">
              <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-3">
                Here right now · {tonightCandidates.length}
              </Text>
              {tonightCandidates.length === 0 ? (
                <View
                  className="rounded-2xl p-6 items-center"
                  style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
                >
                  <Sparkles color={colors.textDim} size={28} />
                  <Text className="text-textMuted text-center mt-2 text-sm">
                    You're the first one here tonight. Sit tight — others usually arrive after 9pm.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14 }}
                >
                  {tonightCandidates.map((c) => (
                    <View key={c.id} className="items-center" style={{ width: 100 }}>
                      <Pressable
                        onPress={() => router.push('/(tabs)' as never)}
                        onLongPress={async () => {
                          try {
                            await feedback.wave();
                            await sendWaveAction(c.id);
                            Alert.alert('Wave sent 👋', `${c.name} will see you waved.`);
                          } catch (e) {
                            const msg = e instanceof Error ? e.message : String(e);
                            Alert.alert("Couldn't wave", msg);
                          }
                        }}
                        delayLongPress={350}
                      >
                        <GlowAvatar uri={c.photo} size={84} online={c.online ?? false} pulse />
                      </Pressable>
                      <Text className="text-white text-sm font-bold mt-2" numberOfLines={1}>
                        {c.name}, {c.age}
                      </Text>
                      {c.tags?.[0] && (
                        <Text className="text-textMuted text-xs" numberOfLines={1}>
                          {c.tags[0]}
                        </Text>
                      )}
                      <Pressable
                        onPress={async () => {
                          try {
                            await feedback.wave();
                            await sendWaveAction(c.id);
                            Alert.alert('Wave sent 👋', `${c.name} will see you waved.`);
                          } catch (e) {
                            Alert.alert("Couldn't wave", e instanceof Error ? e.message : String(e));
                          }
                        }}
                        className="mt-1 px-3 py-1 rounded-full flex-row items-center"
                        style={{ backgroundColor: colors.neon500 + '20', borderWidth: 1, borderColor: colors.neon500 + '60', gap: 4 }}
                      >
                        <Hand color={colors.neon300} size={11} />
                        <Text className="text-neon-300 text-[10px] font-black">WAVE</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        )}

        {/* Nearby venues */}
        <View className="px-5 mt-7">
          <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-3">
            {currentVenue ? 'Switch to' : 'Near you'}
          </Text>
          {nearbyVenues.length === 0 ? (
            <Text className="text-textMuted text-sm">No partnered venues within 10 km.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              {nearbyVenues.map((v) => (
                <VenueRow
                  key={v.id}
                  venue={v}
                  isCurrent={currentVenue?.id === v.id}
                  busy={busyVenueId === v.id}
                  onCheckIn={async () => {
                    if (!coords) return;
                    setBusyVenueId(v.id);
                    try {
                      await checkInVenue(v.id, coords.lat, coords.lng);
                    } catch (e) {
                      const msg = e instanceof Error ? e.message : String(e);
                      if (msg.includes('too_far_from_venue')) {
                        Alert.alert(
                          'Not at this venue',
                          "You need to be inside the bar to check in. If you're partnered, use the QR code on your table instead.",
                        );
                      } else {
                        Alert.alert("Couldn't check in", msg);
                      }
                    } finally {
                      setBusyVenueId(null);
                    }
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

// ─── Venue row ────────────────────────────────────────────────────────

function VenueRow({
  venue,
  isCurrent,
  busy,
  onCheckIn,
}: {
  venue: VenueSummary;
  isCurrent: boolean;
  busy: boolean;
  onCheckIn: () => void;
}) {
  const TypeIcon = venueIcon(venue.type);
  return (
    <View
      className="rounded-2xl overflow-hidden"
      style={{
        backgroundColor: colors.night800,
        borderWidth: 1,
        borderColor: isCurrent ? colors.neon500 : colors.night600,
      }}
    >
      <View className="flex-row">
        {venue.coverPhotoUrl ? (
          <Image source={{ uri: venue.coverPhotoUrl }} style={{ width: 92, height: 92 }} />
        ) : (
          <View
            style={{
              width: 92,
              height: 92,
              backgroundColor: colors.night700,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TypeIcon color={colors.neon300} size={28} />
          </View>
        )}

        <View className="flex-1 px-3 py-2 justify-between">
          <View>
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <Text className="text-white text-base font-bold flex-1" numberOfLines={1}>
                {venue.name}
              </Text>
              <TypeIcon color={colors.textMuted} size={14} />
            </View>
            <Text className="text-textMuted text-xs mt-0.5" numberOfLines={1}>
              {venue.address}
            </Text>
          </View>

          <View className="flex-row items-center justify-between mt-1">
            <View className="flex-row items-center" style={{ gap: 10 }}>
              <View className="flex-row items-center" style={{ gap: 4 }}>
                <MapPin color={colors.textDim} size={12} />
                <Text className="text-textDim text-xs">{formatDistance(venue.distanceM)}</Text>
              </View>
              <View className="flex-row items-center" style={{ gap: 4 }}>
                <Users color={venue.activeCount > 0 ? colors.neon300 : colors.textDim} size={12} />
                <Text
                  className="text-xs font-bold"
                  style={{ color: venue.activeCount > 0 ? colors.neon300 : colors.textDim }}
                >
                  {venue.activeCount}
                </Text>
              </View>
            </View>

            {isCurrent ? (
              <View
                className="px-3 py-1 rounded-full"
                style={{ backgroundColor: colors.neon500 + '20', borderWidth: 1, borderColor: colors.neon500 }}
              >
                <Text className="text-neon-300 text-xs font-bold">Checked in</Text>
              </View>
            ) : (
              <Pressable
                onPress={onCheckIn}
                disabled={busy}
                style={({ pressed }) => ({ opacity: busy ? 0.5 : pressed ? 0.8 : 1 })}
              >
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 }}
                >
                  <Text className="text-white text-xs font-bold">
                    {busy ? '…' : 'Check in'}
                  </Text>
                </LinearGradient>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── helpers ──────────────────────────────────────────────────────────

function venueIcon(type: VenueSummary['type']) {
  switch (type) {
    case 'club': return Music;
    case 'rooftop': return Sparkles;
    case 'speakeasy': return Wine;
    case 'lounge': return Wine;
    case 'bar':
    default: return Wine;
  }
}

function formatDistance(m: number): string {
  if (m < 1000) return `${m} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function formatUntil(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
