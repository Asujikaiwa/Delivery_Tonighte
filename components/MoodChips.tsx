import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Wine, Music, MessageCircle, Sparkles } from 'lucide-react-native';
import type { Mood } from '@/lib/database.types';
import { colors } from '@/constants/theme';

const MOODS: { id: Mood; label: string; Icon: typeof Wine }[] = [
  { id: 'drinks', label: 'Drinks', Icon: Wine },
  { id: 'dancing', label: 'Dancing', Icon: Music },
  { id: 'chatting', label: 'Chatting', Icon: MessageCircle },
  { id: 'open', label: 'Open to anything', Icon: Sparkles },
];

interface MoodChipsProps {
  value: Mood | null;
  onChange: (next: Mood | null) => void;
}

/**
 * Horizontal pill row that lets you broadcast what you're here for tonight.
 * Tapping the active chip clears the mood. Auto-expires server-side after 4h.
 */
export function MoodChips({ value, onChange }: MoodChipsProps) {
  return (
    <View>
      <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">
        I'm here for
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {MOODS.map(({ id, label, Icon }) => {
          const active = value === id;
          return (
            <Pressable
              key={id}
              onPress={() => onChange(active ? null : id)}
              style={({ pressed }) => ({
                opacity: pressed ? 0.8 : 1,
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: active ? colors.neon500 : colors.night800,
                borderWidth: 1,
                borderColor: active ? colors.neon500 : colors.night600,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              })}
            >
              <Icon color={active ? '#fff' : colors.neon300} size={14} />
              <Text
                style={{
                  color: active ? '#fff' : colors.textMuted,
                  fontWeight: '700',
                  fontSize: 13,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
