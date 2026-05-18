import React, { useMemo } from 'react';
import { View, Text, FlatList, Pressable, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlowAvatar } from '@/components/GlowAvatar';
import { useAppStore, Candidate, Match } from '@/store/useAppStore';

/**
 * Matches tab. New matches (no messages yet) live in a horizontal carousel
 * at the top — the empty-chat state is the most fragile moment of the app,
 * so giving them a distinct surface raises the chance the user breaks the
 * ice.
 */
export default function Matches() {
  const matches = useAppStore((s) => s.matches);
  const candidates = useAppStore((s) => s.candidates);
  const messages = useAppStore((s) => s.messages);

  // Match → Candidate (some candidates were already swiped off the deck
  // so we keep the seed-data fallback inside the store)
  const matchCandidate = (m: Match): Candidate | null =>
    candidates.find((c) => c.id === m.candidateId) ??
    // fallback to first seed reference — store handles this in real version
    candidates[0] ?? null;

  const { fresh, conversations } = useMemo(() => {
    const fresh = matches.filter((m) => (messages[m.id]?.length ?? 0) === 0);
    const conversations = matches.filter((m) => (messages[m.id]?.length ?? 0) > 0);
    return { fresh, conversations };
  }, [matches, messages]);

  return (
    <ScreenContainer>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-white text-3xl font-black tracking-tight">Matches</Text>
        <Text className="text-textMuted text-sm mt-1">
          {matches.length} people lit up with you
        </Text>
      </View>

      {/* New matches carousel */}
      {fresh.length > 0 && (
        <View className="mt-4">
          <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase px-5 mb-3">
            New tonight
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}
          >
            {fresh.map((m) => {
              const c = matchCandidate(m);
              if (!c) return null;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => router.push(`/chat/${m.id}`)}
                  className="items-center"
                >
                  <GlowAvatar uri={c.photo} size={68} online={m.online} pulse={m.online} />
                  <Text className="text-white text-sm font-semibold mt-2">{c.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Conversations */}
      <View className="flex-1 mt-6">
        <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase px-5 mb-2">
          Conversations
        </Text>
        <FlatList
          data={conversations}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
          ItemSeparatorComponent={() => <View className="h-px bg-night-700 ml-20" />}
          renderItem={({ item }) => {
            const c = matchCandidate(item);
            if (!c) return null;
            return (
              <Pressable
                onPress={() => router.push(`/chat/${item.id}`)}
                className="flex-row items-center py-3 px-2"
              >
                <GlowAvatar uri={c.photo} size={56} online={item.online} />
                <View className="flex-1 ml-3">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-white text-base font-bold">{c.name}</Text>
                    <Text className="text-textDim text-xs">
                      {formatRelative(item.matchedAt)}
                    </Text>
                  </View>
                  <Text className="text-textMuted text-sm mt-0.5" numberOfLines={1}>
                    {item.lastMessage}
                  </Text>
                </View>
                {item.unread > 0 && (
                  <View className="ml-3 min-w-[22px] h-[22px] px-2 rounded-full bg-neon-500 items-center justify-center"
                    style={{ shadowColor: '#FF107A', shadowOpacity: 0.7, shadowRadius: 8, elevation: 6 }}
                  >
                    <Text className="text-white text-xs font-bold">{item.unread}</Text>
                  </View>
                )}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View className="px-5 mt-8">
              <Text className="text-textMuted text-center">
                Send a first message above to start a thread.
              </Text>
            </View>
          }
        />
      </View>
    </ScreenContainer>
  );
}

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}
