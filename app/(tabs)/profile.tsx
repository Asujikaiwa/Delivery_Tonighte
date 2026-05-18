import React from 'react';
import { View, Text, Image, ScrollView, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  Settings,
  Pencil,
  Sparkles,
  Eye,
  Heart,
  Zap,
  BadgeCheck,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

/**
 * Profile hub. All data now lives in the store; "Edit" pushes the modal,
 * "Preview" shows the user how their card looks to others, and the Glow
 * card routes to the paywall.
 */
export default function Profile() {
  const me = useAppStore((s) => s.me);
  const myPhotos = useAppStore((s) => s.myPhotos);
  const matchesCount = useAppStore((s) => s.matches.length);
  const admirersCount = useAppStore((s) => s.admirersCount);
  if (!me) {
    return (
      <ScreenContainer>
        <View className="flex-1 items-center justify-center">
          <Text className="text-textMuted">Loading profile…</Text>
        </View>
      </ScreenContainer>
    );
  }
  const cover = myPhotos[0]?.public_url ?? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400';

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View className="items-center pt-8 px-6">
          <View
            style={{
              borderRadius: 999,
              padding: 3,
              shadowColor: colors.neon500,
              shadowOpacity: 0.6,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 0 },
              elevation: 12,
            }}
          >
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 999, padding: 3 }}
            >
              <Image
                source={{ uri: cover }}
                style={{
                  width: 132,
                  height: 132,
                  borderRadius: 66,
                  borderWidth: 3,
                  borderColor: colors.night900,
                }}
              />
            </LinearGradient>
          </View>

          <View className="flex-row items-baseline mt-4 gap-2">
            <Text className="text-white text-2xl font-black">{me.name}</Text>
            <Text className="text-white/70 text-xl font-bold">{me.age}</Text>
            {me.verified && (
              <BadgeCheck color={colors.electric500} size={18} style={{ marginBottom: 2 }} />
            )}
          </View>
          <Text className="text-textMuted text-sm">{me.city}</Text>

          {me.paused && (
            <View className="mt-2 px-3 py-1 rounded-full border border-warning/60 bg-warning/10">
              <Text className="text-warning text-xs font-bold">PROFILE PAUSED</Text>
            </View>
          )}

          {/* Edit / Preview actions */}
          <View className="flex-row gap-2 mt-5">
            <Pressable
              onPress={() => router.push('/profile/edit')}
              className="px-5 py-2.5 rounded-full border border-neon-500/60 bg-neon-500/10 flex-row items-center"
              style={{
                shadowColor: colors.neon500,
                shadowOpacity: 0.4,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 0 },
                elevation: 4,
              }}
            >
              <Pencil color={colors.neon300} size={14} />
              <Text className="text-neon-200 font-bold ml-2 text-sm tracking-wide">Edit</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/profile/preview')}
              className="px-5 py-2.5 rounded-full border border-night-600 bg-night-800 flex-row items-center"
            >
              <Eye color={colors.textMuted} size={14} />
              <Text className="text-white font-bold ml-2 text-sm tracking-wide">Preview</Text>
            </Pressable>
          </View>
        </View>

        {/* Stats */}
        <View className="flex-row mt-7 px-6 gap-3">
          <StatCard label="Matches" value={matchesCount} />
          <StatCard
            label={me.is_premium ? 'Liked you' : 'Admirers'}
            value={admirersCount}
            locked={!me.is_premium}
          />
          <StatCard label="Photos" value={myPhotos.length} />
        </View>

        {/* Bio */}
        <View className="mt-6 px-6">
          <SectionHeader title="About" />
          <Text className="text-white text-base leading-6 mt-1">
            {me.bio || (
              <Text className="text-textDim italic">
                No bio yet — tap Edit to add one.
              </Text>
            )}
          </Text>

          {me.interests.length > 0 && (
            <>
              <View className="h-5" />
              <SectionHeader title="Interests" />
              <View className="flex-row flex-wrap gap-2 mt-2">
                {me.interests.map((t) => (
                  <View key={t} className="px-3 py-1.5 rounded-full border border-neon-500/40 bg-neon-500/10">
                    <Text className="text-neon-200 text-xs font-semibold">{t}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        {/* Glow upsell — routes to paywall */}
        {!me.is_premium && (
          <Pressable onPress={() => router.push('/paywall')} className="mt-8 mx-5 rounded-3xl overflow-hidden">
            <LinearGradient
              colors={['#FF107A33', '#9D00FF33']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                padding: 20,
                borderWidth: 1,
                borderColor: colors.neon500 + '55',
                borderRadius: 24,
              }}
            >
              <View className="flex-row items-center mb-2">
                <Sparkles color={colors.neon300} size={16} />
                <Text className="text-neon-200 font-bold ml-2 tracking-widest text-xs uppercase">
                  ToNighte Glow
                </Text>
              </View>
              <Text className="text-white text-lg font-bold mb-1">Stand out after dark</Text>
              <Text className="text-white/70 text-sm leading-5">
                See who liked you, 5 super likes/day, undo swipes, and a profile boost every Friday night.
              </Text>
              <Text className="text-neon-300 text-sm font-bold mt-3">Upgrade →</Text>
            </LinearGradient>
          </Pressable>
        )}

        {me.is_premium && (
          <View className="mt-8 mx-5 rounded-3xl overflow-hidden">
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ padding: 20, borderRadius: 24 }}
            >
              <View className="flex-row items-center">
                <Zap color="#fff" size={18} fill="#fff" />
                <Text className="text-white font-black ml-2 tracking-widest text-sm uppercase">
                  Glow active
                </Text>
              </View>
              <Text className="text-white/90 text-sm leading-5 mt-1">
                You're lit. Renews monthly — manage in Settings.
              </Text>
            </LinearGradient>
          </View>
        )}

        {/* Settings */}
        <Pressable
          onPress={() => router.push('/settings')}
          className="flex-row items-center justify-center mt-8 py-4"
        >
          <Settings color={colors.textMuted} size={16} />
          <Text className="text-textMuted ml-2 text-sm">Settings & privacy</Text>
        </Pressable>
      </ScrollView>
    </ScreenContainer>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
      {title}
    </Text>
  );
}

function StatCard({
  label,
  value,
  locked = false,
}: {
  label: string;
  value: number;
  locked?: boolean;
}) {
  return (
    <View className="flex-1 bg-night-800 border border-night-600 rounded-2xl py-4 items-center">
      {locked ? (
        <View className="flex-row items-center">
          <Text className="text-neon-300 text-2xl font-black">{value}</Text>
          <Heart color={colors.neon500} size={12} fill={colors.neon500} style={{ marginLeft: 4 }} />
        </View>
      ) : (
        <Text className="text-white text-2xl font-black">{value}</Text>
      )}
      <Text className="text-textMuted text-xs mt-1">{label}</Text>
    </View>
  );
}
