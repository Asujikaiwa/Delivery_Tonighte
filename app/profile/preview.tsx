import React from 'react';
import { View, Text, Image, ScrollView, Pressable, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { X, MapPin, BadgeCheck } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * Profile preview — renders the user's own profile the way a stranger sees
 * it in the deck. This is a strong "see what you ship" surface: forces
 * users to look at their own bio before going live.
 */
export default function ProfilePreview() {
  const me = useAppStore((s) => s.me);
  const myPhotos = useAppStore((s) => s.myPhotos);

  if (!me) return null;
  const urls = myPhotos.map((p) => p.public_url);
  const cover = urls[0];
  const extras = urls.slice(1);

  return (
    <ScreenContainer edgeToEdge>
      {/* Close button */}
      <Pressable
        onPress={() => router.back()}
        hitSlop={10}
        className="absolute top-12 right-4 z-10 w-10 h-10 rounded-full bg-night-900/80 items-center justify-center"
      >
        <X color="#fff" size={20} strokeWidth={2.5} />
      </Pressable>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover card — matches the SwipeCard styling */}
        <View
          style={{
            width: SCREEN_WIDTH,
            aspectRatio: 0.72,
            backgroundColor: colors.night700,
          }}
        >
          {cover ? (
            <Image source={{ uri: cover }} style={{ width: '100%', height: '100%' }} />
          ) : (
            <EmptyCover />
          )}

          <LinearGradient
            colors={['transparent', 'rgba(7,7,11,0.95)']}
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '55%' }}
          />

          <View style={{ position: 'absolute', bottom: 20, left: 20, right: 20 }}>
            <View className="flex-row items-end gap-2">
              <Text className="text-white text-3xl font-black tracking-tight">
                {me.name}
              </Text>
              <Text className="text-white/80 text-2xl font-bold">{me.age}</Text>
              {me.verified && (
                <BadgeCheck color={colors.electric500} size={22} style={{ marginBottom: 4 }} />
              )}
            </View>

            <View className="flex-row items-center mt-2">
              <MapPin color={colors.neon300} size={14} />
              <Text className="text-neon-200 text-xs ml-1 tracking-wide">
                {me.city}
              </Text>
            </View>
          </View>
        </View>

        {/* About */}
        <View className="px-5 pt-6">
          <SectionHeader title="About" />
          <Text className="text-white text-base leading-6 mt-1">
            {me.bio || <Text className="text-textDim italic">No bio yet — tap edit to add one.</Text>}
          </Text>

          {/* Interests */}
          {me.interests.length > 0 && (
            <View className="mt-7">
              <SectionHeader title="Interests" />
              <View className="flex-row flex-wrap gap-2 mt-2">
                {me.interests.map((t) => (
                  <View
                    key={t}
                    className="px-3 py-1.5 rounded-full border border-neon-500/40 bg-neon-500/10"
                  >
                    <Text className="text-neon-200 text-xs font-semibold">{t}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Extra photos */}
          {extras.length > 0 && (
            <View className="mt-7">
              <SectionHeader title="More photos" />
              <View className="flex-row flex-wrap mt-2" style={{ gap: 8 }}>
                {extras.map((uri) => (
                  <Image
                    key={uri}
                    source={{ uri }}
                    style={{
                      width: (SCREEN_WIDTH - 48) / 2,
                      aspectRatio: 0.75,
                      borderRadius: 14,
                    }}
                  />
                ))}
              </View>
            </View>
          )}
        </View>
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

function EmptyCover() {
  return (
    <View className="flex-1 items-center justify-center bg-night-800">
      <Text className="text-textMuted">Add a photo to see your card</Text>
    </View>
  );
}
