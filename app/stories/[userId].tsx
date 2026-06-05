import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Image, ActivityIndicator, Alert, Dimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, runOnJS } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { fetchStoriesFromMatches } from '@/lib/db';
import type { StoryItem } from '@/lib/database.types';
import { colors } from '@/constants/theme';

const STORY_DURATION_MS = 5000;

/**
 * Full-screen story viewer. Tap right → next, tap left → prev. Holds for
 * 5 seconds per story. Auto-closes after the last one. Top progress bars
 * mirror Instagram/Snapchat conventions.
 */
export default function StoryViewer() {
  const { userId } = useLocalSearchParams<{ userId: string }>();

  const [name, setName] = useState<string>('Story');
  const [photo, setPhoto] = useState<string | null>(null);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const progress = useSharedValue(0);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const groups = await fetchStoriesFromMatches();
        const me = groups.find((g) => g.user_id === userId);
        if (me) {
          setName(me.name);
          setPhoto(me.photo);
          setStories(me.stories);
        }
      } catch (e) {
        Alert.alert("Couldn't load stories", e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  const advance = (delta: number) => {
    const next = idx + delta;
    if (next < 0) return;
    if (next >= stories.length) {
      router.back();
      return;
    }
    setIdx(next);
  };

  useEffect(() => {
    if (!stories.length) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration: STORY_DURATION_MS }, (finished) => {
      'worklet';
      if (finished) runOnJS(advance)(1);
    });
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, stories.length]);

  const barStyle = (i: number) => useAnimatedStyle(() => ({
    width: `${i < idx ? 100 : i === idx ? progress.value * 100 : 0}%`,
  }));

  if (loading) {
    return (
      <ScreenContainer edgeToEdge>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.neon500} size="large" />
        </View>
      </ScreenContainer>
    );
  }

  if (!stories.length) {
    return (
      <ScreenContainer edgeToEdge>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text className="text-white text-base">No stories from this person right now.</Text>
          <Pressable onPress={() => router.back()} className="mt-6 px-5 py-2 rounded-full" style={{ backgroundColor: colors.night700 }}>
            <Text className="text-white font-bold">Close</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const current = stories[idx];
  const W = Dimensions.get('window').width;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Image source={{ uri: current.public_url }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />

      {/* progress bars */}
      <View style={{ position: 'absolute', top: 56, left: 8, right: 8, flexDirection: 'row', gap: 4 }}>
        {stories.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' }}>
            <Animated.View style={[{ height: 2, backgroundColor: '#fff' }, barStyle(i)]} />
          </View>
        ))}
      </View>

      {/* header */}
      <View style={{ position: 'absolute', top: 72, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {photo && <Image source={{ uri: photo }} style={{ width: 32, height: 32, borderRadius: 16 }} />}
        <Text className="text-white font-bold flex-1">{name}</Text>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <X color="#fff" size={26} />
        </Pressable>
      </View>

      {/* caption */}
      {current.caption ? (
        <View style={{ position: 'absolute', bottom: 64, left: 16, right: 16 }}>
          <Text className="text-white text-base font-semibold" style={{ textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6 }}>
            {current.caption}
          </Text>
        </View>
      ) : null}

      {/* tap zones */}
      <Pressable
        onPress={() => advance(-1)}
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: W * 0.35 }}
      />
      <Pressable
        onPress={() => advance(1)}
        style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: W * 0.35 }}
      />
    </View>
  );
}
