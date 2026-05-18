import React from 'react';
import { View, Text, Modal, Pressable, ScrollView } from 'react-native';
import Animated, { FadeIn, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { X, Sparkles } from 'lucide-react-native';
import { ICEBREAKER_PROMPTS } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

interface IcebreakerSheetProps {
  visible: boolean;
  onClose: () => void;
  onPick: (prompt: string) => void;
}

/**
 * Bottom-sheet of curated conversation starters. Tapping one sends it
 * straight into the chat (as a special icebreaker message) and closes the
 * sheet — one tap from "stuck" to "ball in their court".
 */
export function IcebreakerSheet({ visible, onClose, onPick }: IcebreakerSheetProps) {
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(180)}
        style={{ flex: 1, backgroundColor: 'rgba(7,7,11,0.7)' }}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} />

        <Animated.View
          entering={SlideInDown.duration(280)}
          exiting={SlideOutDown.duration(200)}
          style={{
            backgroundColor: colors.night900,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderColor: colors.night600,
            paddingBottom: 24,
            maxHeight: '70%',
          }}
        >
          <View className="items-center pt-3 pb-1">
            <View className="w-10 h-1 rounded-full bg-night-600" />
          </View>

          <View className="flex-row items-center justify-between px-5 py-3">
            <View className="flex-row items-center">
              <Sparkles color={colors.neon300} size={18} />
              <Text className="text-white text-xl font-black ml-2">Icebreakers</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <X color={colors.textMuted} size={22} />
            </Pressable>
          </View>

          <Text className="text-textMuted text-sm px-5 mb-2">
            Pick one — we'll send it for you.
          </Text>

          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6 }}>
            {ICEBREAKER_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => {
                  onPick(prompt);
                  onClose();
                }}
                className="rounded-2xl p-4 mb-2"
                style={({ pressed }) => ({
                  backgroundColor: colors.night800,
                  borderWidth: 1,
                  borderColor: pressed ? colors.neon500 : colors.night600,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <Text className="text-white text-base leading-5">{prompt}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
