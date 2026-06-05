import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Plus, X, Sparkles } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import type { ProfilePrompt } from '@/lib/database.types';
import { colors, gradients } from '@/constants/theme';

/** Pre-written prompt questions; user picks up to 3 and answers each. */
const PROMPT_BANK = [
  'My ideal Friday night is…',
  'You should not date me if…',
  'Best pickup line I ever heard:',
  'Two truths and a lie:',
  'I get way too excited about…',
  'Order what I order:',
  'A neon sign I want above my bed:',
  'I want someone who can…',
  'My most controversial opinion is…',
  'A green flag for me is…',
];

export default function PromptsEditor() {
  const me = useAppStore((s) => s.me);
  const updateProfile = useAppStore((s) => s.updateProfile);

  const [prompts, setPrompts] = useState<ProfilePrompt[]>(
    (me?.prompts ?? []).slice(0, 3),
  );
  const [picking, setPicking] = useState(false);

  const save = async () => {
    try {
      const cleaned = prompts
        .filter((p) => p.question.trim() && p.answer.trim())
        .slice(0, 3);
      await updateProfile({ prompts: cleaned });
      router.back();
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof Error ? e.message : String(e));
    }
  };

  const update = (idx: number, patch: Partial<ProfilePrompt>) => {
    setPrompts((arr) => arr.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const remove = (idx: number) => setPrompts((arr) => arr.filter((_, i) => i !== idx));

  const add = (question: string) => {
    if (prompts.length >= 3) return;
    setPrompts((arr) => [...arr, { question, answer: '' }]);
    setPicking(false);
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white text-base font-bold flex-1 text-center">Prompts</Text>
        <Pressable onPress={save}>
          <Text className="text-neon-300 text-base font-bold">Save</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
          <View className="flex-row items-center" style={{ gap: 6 }}>
            <Sparkles color={colors.neon300} size={14} />
            <Text className="text-textMuted text-sm flex-1">
              Pick up to 3. Prompts give people something specific to message you about — they convert way better than a generic bio.
            </Text>
          </View>

          {prompts.map((p, i) => (
            <View
              key={i}
              className="rounded-2xl p-4"
              style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
            >
              <View className="flex-row items-start">
                <Text className="text-neon-300 text-sm font-bold flex-1" numberOfLines={2}>
                  {p.question}
                </Text>
                <Pressable onPress={() => remove(i)} hitSlop={8} className="ml-2">
                  <X color={colors.textMuted} size={18} />
                </Pressable>
              </View>
              <TextInput
                value={p.answer}
                onChangeText={(v) => update(i, { answer: v })}
                placeholder="Your answer…"
                placeholderTextColor={colors.textDim}
                multiline
                maxLength={140}
                style={{ color: '#fff', fontSize: 16, marginTop: 8, minHeight: 60 }}
              />
              <Text className="text-textDim text-xs text-right">
                {p.answer.length}/140
              </Text>
            </View>
          ))}

          {prompts.length < 3 && !picking && (
            <Pressable
              onPress={() => setPicking(true)}
              className="rounded-2xl items-center justify-center py-5 flex-row"
              style={{
                backgroundColor: colors.night800,
                borderWidth: 1,
                borderColor: colors.neon500 + '60',
                borderStyle: 'dashed',
                gap: 8,
              }}
            >
              <Plus color={colors.neon300} size={18} />
              <Text className="text-neon-300 font-bold">Add a prompt</Text>
            </Pressable>
          )}

          {picking && (
            <View className="rounded-2xl p-3" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
              <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">
                Pick a prompt
              </Text>
              <View style={{ gap: 6 }}>
                {PROMPT_BANK.filter((q) => !prompts.some((p) => p.question === q)).map((q) => (
                  <Pressable
                    key={q}
                    onPress={() => add(q)}
                    className="rounded-xl px-3 py-3"
                    style={{ backgroundColor: colors.night700 }}
                  >
                    <Text className="text-white text-sm">{q}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => setPicking(false)} className="mt-2 py-2 items-center">
                <Text className="text-textMuted text-sm">Cancel</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
