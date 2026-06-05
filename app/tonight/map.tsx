import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ChevronLeft, MapPin, Users, Sparkles } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

/**
 * Schematic "heatmap" view of nearby venues. We deliberately don't ship
 * react-native-maps yet (adds 6 MB to the bundle + Google Maps API setup).
 * Instead we render the venues as glowing dots arranged by approximate
 * direction + distance — feels mapsy at a fraction of the cost.
 *
 * The brightness of each dot scales with `active_count`, so the busiest
 * venue is the obvious choice for tonight.
 */
export default function VenueMap() {
  const venues = useAppStore((s) => s.nearbyVenues);

  // Sort by active count desc; group into 3 rings by distance.
  const sorted = [...venues].sort((a, b) => b.activeCount - a.activeCount);
  const maxActive = Math.max(1, ...sorted.map((v) => v.activeCount));

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-white text-base font-bold">Heatmap</Text>
          <Text className="text-textMuted text-xs">
            {venues.length} venues · brightest = busiest
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <View
          className="rounded-2xl overflow-hidden"
          style={{
            backgroundColor: colors.night950,
            borderWidth: 1,
            borderColor: colors.night600,
            aspectRatio: 1,
            padding: 16,
          }}
        >
          {/* faux concentric rings */}
          {[0.85, 0.6, 0.35].map((r) => (
            <View
              key={r}
              style={{
                position: 'absolute',
                top: `${(1 - r) * 50}%`, left: `${(1 - r) * 50}%`,
                right: `${(1 - r) * 50}%`, bottom: `${(1 - r) * 50}%`,
                borderWidth: 1, borderColor: colors.night700,
                borderRadius: 9999,
              }}
            />
          ))}
          {/* you marker (center) */}
          <View
            style={{
              position: 'absolute', top: '50%', left: '50%',
              marginLeft: -10, marginTop: -10,
              width: 20, height: 20, borderRadius: 10,
              backgroundColor: colors.electric500,
              shadowColor: colors.electric500, shadowOpacity: 0.8,
              shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 8,
            }}
          />
          {/* venue dots */}
          {sorted.slice(0, 12).map((v, i) => {
            // distribute around the rings — first 3 inner, next 5 middle, rest outer
            const ring = i < 3 ? 0.2 : i < 8 ? 0.35 : 0.45;
            const angle = (i * (360 / Math.max(3, Math.min(sorted.length, 12)))) * (Math.PI / 180);
            const dx = Math.cos(angle) * ring * 100;
            const dy = Math.sin(angle) * ring * 100;
            const intensity = Math.max(0.25, v.activeCount / maxActive);
            const size = 12 + intensity * 18;
            return (
              <Pressable
                key={v.id}
                onPress={() => router.replace('/(tabs)/tonight' as never)}
                style={{
                  position: 'absolute',
                  top: `${50 + dy}%`, left: `${50 + dx}%`,
                  marginLeft: -size / 2, marginTop: -size / 2,
                }}
              >
                <View
                  style={{
                    width: size, height: size, borderRadius: size / 2,
                    backgroundColor: colors.neon500,
                    opacity: 0.35 + intensity * 0.65,
                    shadowColor: colors.neon500,
                    shadowOpacity: 0.6 + intensity * 0.4,
                    shadowRadius: 8 + intensity * 12,
                    shadowOffset: { width: 0, height: 0 },
                    elevation: 6,
                  }}
                />
              </Pressable>
            );
          })}
        </View>

        <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
          Where the night is at
        </Text>

        <View style={{ gap: 8 }}>
          {sorted.slice(0, 8).map((v, i) => (
            <View
              key={v.id}
              className="rounded-2xl px-4 py-3 flex-row items-center"
              style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600, gap: 12 }}
            >
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 28, height: 28, borderRadius: 14,
                  alignItems: 'center', justifyContent: 'center',
                  opacity: 0.5 + (v.activeCount / maxActive) * 0.5,
                }}
              >
                <Text className="text-white text-[10px] font-black">{i + 1}</Text>
              </LinearGradient>
              <View className="flex-1">
                <Text className="text-white font-bold" numberOfLines={1}>{v.name}</Text>
                <View className="flex-row items-center mt-0.5" style={{ gap: 10 }}>
                  <View className="flex-row items-center" style={{ gap: 3 }}>
                    <MapPin color={colors.textDim} size={11} />
                    <Text className="text-textDim text-xs">{(v.distanceM / 1000).toFixed(1)} km</Text>
                  </View>
                  <View className="flex-row items-center" style={{ gap: 3 }}>
                    <Users color={v.activeCount > 0 ? colors.neon300 : colors.textDim} size={11} />
                    <Text
                      className="text-xs font-bold"
                      style={{ color: v.activeCount > 0 ? colors.neon300 : colors.textDim }}
                    >
                      {v.activeCount}
                    </Text>
                  </View>
                </View>
              </View>
              {v.activeCount > maxActive * 0.7 && (
                <View className="flex-row items-center" style={{ gap: 3 }}>
                  <Sparkles color={colors.neon300} size={12} />
                  <Text className="text-neon-300 text-[10px] font-black tracking-widest">HOT</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
