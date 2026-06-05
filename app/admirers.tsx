import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, Image, Alert, ActivityIndicator } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ChevronLeft, Heart, Sparkles, Lock, Star } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { fetchAdmirers, countAdmirers } from '@/lib/db';
import type { AdmirerRpcRow } from '@/lib/database.types';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

/**
 * Admirers — people who liked me but I haven't swiped on yet.
 * Free users see the count + blurred faces. Premium unlocks the full list.
 *
 * This is a high-leverage monetization surface: people who can see "12 likes
 * you" but can't see the faces convert at much higher rates.
 */
export default function Admirers() {
  const me = useAppStore((s) => s.me);
  const likeCandidate = useAppStore((s) => s.likeCandidate);
  const passCandidate = useAppStore((s) => s.passCandidate);

  const [admirers, setAdmirers] = useState<AdmirerRpcRow[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        if (me?.is_premium) {
          const list = await fetchAdmirers();
          setAdmirers(list);
          setCount(list.length);
        } else {
          const n = await countAdmirers();
          setCount(n);
        }
      } catch (e) {
        Alert.alert("Couldn't load", e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [me?.is_premium]);

  const likeBack = async (id: string) => {
    try {
      const match = await likeCandidate(id);
      setAdmirers((arr) => arr.filter((a) => a.id !== id));
      setCount((c) => Math.max(0, c - 1));
      if (match) {
        Alert.alert("It's a match! 💫", `${match.name} liked you back.`, [
          { text: 'Open chat', onPress: () => router.push(`/chat/${match.id}` as never) },
          { text: 'Later', style: 'cancel' },
        ]);
      }
    } catch (e) {
      Alert.alert("Couldn't like", e instanceof Error ? e.message : String(e));
    }
  };

  const passOne = async (id: string) => {
    try {
      await passCandidate(id);
      setAdmirers((arr) => arr.filter((a) => a.id !== id));
      setCount((c) => Math.max(0, c - 1));
    } catch (e) {
      Alert.alert("Couldn't pass", e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-white text-base font-bold">Admirers</Text>
          <Text className="text-textMuted text-xs">
            {count > 0 ? `${count} ${count === 1 ? 'person likes' : 'people like'} you` : 'No likes yet'}
          </Text>
        </View>
        {me?.is_premium && (
          <View className="px-2 py-1 rounded-full" style={{ backgroundColor: colors.neon500 + '20' }}>
            <Text className="text-neon-300 text-[10px] font-black tracking-widest">PREMIUM</Text>
          </View>
        )}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.neon500} size="large" />
        </View>
      ) : !me?.is_premium ? (
        <PremiumGate count={count} onUpgrade={() => router.push('/paywall' as never)} />
      ) : (
        <FlatList
          data={admirers}
          keyExtractor={(a) => a.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingVertical: 16, gap: 12 }}
          renderItem={({ item }) => (
            <AdmirerCard
              admirer={item}
              onLike={() => likeBack(item.id)}
              onPass={() => passOne(item.id)}
            />
          )}
          ListEmptyComponent={
            <View className="items-center mt-16 px-8">
              <Heart color={colors.textDim} size={48} />
              <Text className="text-white text-base font-bold mt-3 text-center">
                No admirers yet
              </Text>
              <Text className="text-textMuted text-center text-sm mt-1">
                When someone likes your profile, they'll show up here so you can decide.
              </Text>
            </View>
          }
        />
      )}
    </ScreenContainer>
  );
}

function PremiumGate({ count, onUpgrade }: { count: number; onUpgrade: () => void }) {
  return (
    <View className="flex-1 items-center justify-center px-8">
      <View
        className="w-24 h-24 rounded-full items-center justify-center"
        style={{
          backgroundColor: colors.night800,
          borderWidth: 2,
          borderColor: colors.neon500,
          shadowColor: colors.neon500,
          shadowOpacity: 0.6,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 0 },
          elevation: 12,
        }}
      >
        <Lock color={colors.neon300} size={36} />
      </View>
      <Text className="text-white text-3xl font-black mt-6 text-center">
        {count > 0 ? `${count} like${count === 1 ? '' : 's'}` : 'Likes you'}
      </Text>
      <Text className="text-textMuted text-center mt-2 text-base leading-6 max-w-[280px]">
        See everyone who liked you tonight, in one tap. Skip the swipe queue and match instantly.
      </Text>

      <Pressable onPress={onUpgrade} className="w-full mt-8">
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 999, paddingVertical: 16, alignItems: 'center',
            flexDirection: 'row', justifyContent: 'center',
            shadowColor: colors.neon500, shadowOpacity: 0.5,
            shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10,
          }}
        >
          <Sparkles color="#fff" size={18} />
          <Text className="text-white text-base font-black ml-2 tracking-wide">
            Unlock with Glow
          </Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

function AdmirerCard({
  admirer,
  onLike,
  onPass,
}: {
  admirer: AdmirerRpcRow;
  onLike: () => void;
  onPass: () => void;
}) {
  return (
    <View
      className="flex-1 rounded-2xl overflow-hidden"
      style={{
        backgroundColor: colors.night800,
        borderWidth: 1,
        borderColor: admirer.super_like ? colors.electric500 : colors.night600,
        aspectRatio: 3 / 4,
      }}
    >
      {admirer.photo ? (
        <Image source={{ uri: admirer.photo }} style={{ flex: 1, width: '100%' }} />
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.night700 }} />
      )}

      {admirer.super_like && (
        <View
          className="absolute top-2 left-2 px-2 py-1 rounded-full flex-row items-center"
          style={{
            backgroundColor: colors.electric500 + 'cc',
            gap: 4,
          }}
        >
          <Star color="#fff" size={10} fill="#fff" />
          <Text className="text-white text-[10px] font-black tracking-widest">SUPER</Text>
        </View>
      )}

      <LinearGradient
        colors={['transparent', 'rgba(7,7,11,0.95)']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120, padding: 12 }}
      >
        <Text className="text-white text-base font-black" numberOfLines={1}>
          {admirer.name}, {admirer.age}
        </Text>
        <View className="flex-row mt-2" style={{ gap: 8 }}>
          <Pressable
            onPress={onPass}
            className="flex-1 py-2 rounded-full items-center"
            style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
          >
            <Text className="text-white text-xs font-bold">Pass</Text>
          </Pressable>
          <Pressable onPress={onLike} className="flex-1 rounded-full overflow-hidden">
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ paddingVertical: 8, alignItems: 'center' }}
            >
              <Text className="text-white text-xs font-bold">Like back</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}
