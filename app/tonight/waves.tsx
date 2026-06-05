import React, { useEffect } from 'react';
import { View, Text, FlatList, Pressable, Alert, Image } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Hand, Heart } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

/**
 * Incoming waves list — people at the same venue who tapped the wave button
 * on your face. Tapping a wave gives you the choice to like back (turns
 * into a swipe) or ignore. Waves auto-expire after 4h server-side.
 */
export default function Waves() {
  const waves = useAppStore((s) => s.incomingWaves);
  const refreshIncomingWaves = useAppStore((s) => s.refreshIncomingWaves);
  const markWavesRead = useAppStore((s) => s.markWavesRead);
  const likeCandidate = useAppStore((s) => s.likeCandidate);

  useEffect(() => {
    refreshIncomingWaves().catch(() => {});
    markWavesRead().catch(() => {});
  }, [refreshIncomingWaves, markWavesRead]);

  const likeBack = async (senderId: string) => {
    try {
      const match = await likeCandidate(senderId);
      if (match) {
        Alert.alert("It's a match! 💫", `${match.name} also liked you.`, [
          { text: 'Open chat', onPress: () => router.push(`/chat/${match.id}` as never) },
          { text: 'Later', style: 'cancel' },
        ]);
      }
    } catch (e) {
      Alert.alert("Couldn't like back", e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-white text-base font-bold">Waves</Text>
          <Text className="text-textMuted text-xs">
            {waves.length} {waves.length === 1 ? 'person' : 'people'} waved at you tonight
          </Text>
        </View>
      </View>

      <FlatList
        data={waves}
        keyExtractor={(w) => w.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => (
          <View
            className="rounded-2xl overflow-hidden"
            style={{
              backgroundColor: colors.night800,
              borderWidth: 1,
              borderColor: item.readAt ? colors.night600 : colors.neon500 + '80',
            }}
          >
            <View className="flex-row items-center p-3" style={{ gap: 12 }}>
              {item.senderPhoto ? (
                <Image source={{ uri: item.senderPhoto }} style={{ width: 56, height: 56, borderRadius: 28 }} />
              ) : (
                <View
                  style={{
                    width: 56, height: 56, borderRadius: 28,
                    backgroundColor: colors.night700, alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Hand color={colors.neon300} size={22} />
                </View>
              )}
              <View className="flex-1">
                <View className="flex-row items-center" style={{ gap: 6 }}>
                  <Hand color={colors.neon300} size={14} />
                  <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
                    Wave
                  </Text>
                </View>
                <Text className="text-white text-base font-bold mt-0.5">{item.senderName}</Text>
                {item.venueName && (
                  <Text className="text-textMuted text-xs mt-0.5">at {item.venueName}</Text>
                )}
                {item.message ? (
                  <Text className="text-white text-sm mt-1" numberOfLines={2}>
                    “{item.message}”
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => likeBack(item.senderId)} hitSlop={8}>
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 44, height: 44, borderRadius: 22,
                    alignItems: 'center', justifyContent: 'center',
                    shadowColor: colors.neon500, shadowOpacity: 0.5,
                    shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6,
                  }}
                >
                  <Heart color="#fff" size={18} />
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View className="items-center mt-16 px-8">
            <Hand color={colors.textDim} size={48} />
            <Text className="text-white text-base font-bold mt-3 text-center">
              No waves yet
            </Text>
            <Text className="text-textMuted text-center text-sm mt-1">
              When you check in at a venue, people there can wave at you. Check back here when the night gets going.
            </Text>
          </View>
        }
      />
    </ScreenContainer>
  );
}
