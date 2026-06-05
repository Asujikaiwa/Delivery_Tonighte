import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronLeft,
  Send,
  Image as ImageIcon,
  Sparkles,
  MoreVertical,
  Check,
  CheckCheck,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlowAvatar } from '@/components/GlowAvatar';
import { TypingIndicator } from '@/components/TypingIndicator';
import { IcebreakerSheet } from '@/components/IcebreakerSheet';
import { useAppStore, Message } from '@/store/useAppStore';
import { subscribeMatchMessages } from '@/lib/realtime';
import { colors, gradients } from '@/constants/theme';

const STOCK_PHOTOS = [
  'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=600',
  'https://images.unsplash.com/photo-1514315384763-ba401779410f?w=600',
  'https://images.unsplash.com/photo-1485872299712-c47d6403ec55?w=600',
];

/**
 * Chat detail. Now wired with:
 *   • Photo messages       (stub picker for now)
 *   • Icebreaker sheet     — quick conversation starters
 *   • Typing indicator     — mocked, shows briefly after we send
 *   • Read receipts        — single/double check by message
 *   • Unmatch              — destructive option from header menu
 */
export default function ChatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = id ?? '';

  const messages = useAppStore((s) => s.messages[matchId] ?? []);
  const match = useAppStore((s) => s.matches.find((m) => m.id === matchId));
  const candidate = useAppStore((s) =>
    s.candidates.find((c) => c.id === match?.candidateId) ?? null,
  );
  const sendMessage = useAppStore((s) => s.sendMessage);
  const sendPhoto = useAppStore((s) => s.sendPhoto);
  const sendIcebreaker = useAppStore((s) => s.sendIcebreaker);
  const markRead = useAppStore((s) => s.markRead);
  const unmatch = useAppStore((s) => s.unmatch);

  const [draft, setDraft] = useState('');
  const [showIcebreakers, setShowIcebreakers] = useState(false);
  const [theyAreTyping, setTheyAreTyping] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const refreshMessages = useAppStore((s) => s.refreshMessages);

  useEffect(() => {
    if (!matchId) return;
    refreshMessages(matchId).catch(() => {});
    markRead(matchId).catch(() => {});
  }, [matchId, markRead, refreshMessages]);

  // Subscribe to realtime message inserts for this match
  useEffect(() => {
    if (!matchId) return;
    const ingest = useAppStore.getState().ingestMessage;
    const channel = subscribeMatchMessages(matchId, ingest);
    return () => {
      channel.unsubscribe();
    };
  }, [matchId]);

  // Mock: show typing indicator briefly 1s after we send, then "they"
  // never actually reply — leave hooks here for a real backend.
  useEffect(() => {
    if (messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (last.from !== 'me') return;
    const t1 = setTimeout(() => setTheyAreTyping(true), 800);
    const t2 = setTimeout(() => setTheyAreTyping(false), 3500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [messages]);

  const displayName = match?.name || candidate?.name || 'Match';
  const displayPhoto =
    match?.photo || candidate?.photo ||
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200';

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !matchId) return;
    setDraft('');
    try {
      await sendMessage(matchId, text);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) {
      Alert.alert("Couldn't send", e instanceof Error ? e.message : String(e));
      setDraft(text); // restore on failure
    }
  };

  const handlePickPhoto = async () => {
    const url = STOCK_PHOTOS[Math.floor(Math.random() * STOCK_PHOTOS.length)];
    try {
      await sendPhoto(matchId, url);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) {
      Alert.alert("Couldn't send photo", e instanceof Error ? e.message : String(e));
    }
  };

  const handleIcebreakerPick = async (prompt: string) => {
    try {
      await sendIcebreaker(matchId, prompt);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) {
      Alert.alert("Couldn't send", e instanceof Error ? e.message : String(e));
    }
  };

  const openMenu = () => {
    Alert.alert(displayName, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: '🌹 Send rose',  onPress: () => router.push(`/store` as never) },
      { text: '💌 Send tip',   onPress: () => router.push(`/tip/${matchId}` as never) },
      { text: '🎁 Gift Glow',  onPress: () => router.push(`/gift/${matchId}` as never) },
      { text: 'Report user', onPress: () => router.push(`/report/${matchId}` as never) },
      {
        text: 'Unmatch',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Unmatch?', "You'll both stop seeing this conversation.", [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Unmatch',
              style: 'destructive',
              onPress: async () => {
                try {
                  await unmatch(matchId);
                  router.back();
                } catch (e) {
                  Alert.alert("Couldn't unmatch", e instanceof Error ? e.message : String(e));
                }
              },
            },
          ]),
      },
    ]);
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} className="w-10 h-10 items-center justify-center" hitSlop={8}>
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <GlowAvatar uri={displayPhoto} size={40} online={match?.online ?? false} />
        <View className="ml-3 flex-1">
          <Text className="text-white text-base font-bold">{displayName}</Text>
          <Text className="text-neon-300 text-xs">
            {match?.online ? 'online now' : 'offline'}
          </Text>
        </View>
        <Pressable onPress={openMenu} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <MoreVertical color={colors.textMuted} size={22} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          renderItem={({ item }) => <Bubble msg={item} />}
          ListFooterComponent={theyAreTyping ? <TypingIndicator /> : null}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        {/* Composer */}
        <View className="px-4 py-3 border-t border-night-700 bg-night-900">
          <View className="flex-row items-center gap-2">
            <Pressable onPress={() => setShowIcebreakers(true)} hitSlop={8}>
              <View
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
              >
                <Sparkles color={colors.neon300} size={18} />
              </View>
            </Pressable>

            <Pressable onPress={handlePickPhoto} hitSlop={8}>
              <View
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
              >
                <ImageIcon color={colors.electric500} size={18} />
              </View>
            </Pressable>

            <View
              className="flex-1 rounded-full px-4 py-2.5"
              style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
            >
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Say something fun…"
                placeholderTextColor={colors.textDim}
                style={{ color: '#fff', fontSize: 15 }}
                multiline
                maxLength={500}
              />
            </View>

            <Pressable
              onPress={handleSend}
              disabled={!draft.trim()}
              style={({ pressed }) => ({ opacity: !draft.trim() ? 0.4 : pressed ? 0.85 : 1 })}
            >
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 44, height: 44, borderRadius: 22,
                  alignItems: 'center', justifyContent: 'center',
                  shadowColor: colors.neon500, shadowOpacity: 0.6,
                  shadowRadius: 12, shadowOffset: { width: 0, height: 0 },
                  elevation: 8,
                }}
              >
                <Send color="#fff" size={18} />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <IcebreakerSheet
        visible={showIcebreakers}
        onClose={() => setShowIcebreakers(false)}
        onPick={handleIcebreakerPick}
      />
    </ScreenContainer>
  );
}

// ─── Bubble ──────────────────────────────────────────────────────────

function Bubble({ msg }: { msg: Message }) {
  const isMine = msg.from === 'me';

  if (msg.kind === 'photo' && msg.photoUrl) {
    return (
      <View className={isMine ? 'self-end' : 'self-start'}>
        <Image
          source={{ uri: msg.photoUrl }}
          style={{
            width: 200,
            aspectRatio: 1,
            borderRadius: 18,
            ...(isMine
              ? { borderBottomRightRadius: 4 }
              : { borderBottomLeftRadius: 4 }),
          }}
        />
        {isMine && <ReadReceipt msg={msg} />}
      </View>
    );
  }

  if (msg.kind === 'icebreaker') {
    return (
      <View className={`${isMine ? 'self-end' : 'self-start'} max-w-[78%]`}>
        <View
          className="px-4 py-3"
          style={{
            backgroundColor: colors.neon500 + '15',
            borderRadius: 18,
            borderWidth: 1,
            borderColor: colors.neon500 + '60',
            ...(isMine
              ? { borderBottomRightRadius: 4 }
              : { borderBottomLeftRadius: 4 }),
          }}
        >
          <Text className="text-neon-200 text-[10px] font-bold tracking-widest mb-1">
            ICEBREAKER
          </Text>
          <Text className="text-white text-[15px] leading-5">{msg.text}</Text>
        </View>
        {isMine && <ReadReceipt msg={msg} />}
      </View>
    );
  }

  if (isMine) {
    return (
      <View className="self-end max-w-[78%]">
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 18,
            borderBottomRightRadius: 4,
            paddingHorizontal: 14,
            paddingVertical: 10,
            shadowColor: colors.neon500,
            shadowOpacity: 0.45,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 0 },
            elevation: 4,
          }}
        >
          <Text className="text-white text-[15px] leading-5">{msg.text}</Text>
        </LinearGradient>
        <ReadReceipt msg={msg} />
      </View>
    );
  }

  return (
    <View className="self-start max-w-[78%]">
      <View
        className="bg-night-700 px-4 py-2.5 border border-night-600"
        style={{ borderRadius: 18, borderBottomLeftRadius: 4 }}
      >
        <Text className="text-white text-[15px] leading-5">{msg.text}</Text>
      </View>
    </View>
  );
}

function ReadReceipt({ msg }: { msg: Message }) {
  // Mock: assume sent successfully; if msg.readAt — show double check.
  // For our own messages, fake "delivered" if older than 2s.
  const delivered = Date.now() - msg.sentAt > 1000;
  const seen = !!msg.readAt;
  const Icon = seen ? CheckCheck : Check;
  const color = seen ? colors.electric500 : colors.textDim;
  if (!delivered) return null;
  return (
    <View className="self-end mt-0.5 pr-1">
      <Icon color={color} size={11} strokeWidth={3} />
    </View>
  );
}
