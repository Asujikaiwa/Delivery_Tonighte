import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, AlertTriangle, Check } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore, REPORT_REASONS } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

/**
 * Report flow. User picks a reason → we treat it as a server-side report
 * (here just stubbed) which also unmatches the candidate and adds them to
 * the blocked list so they can't re-appear.
 */
export default function ReportFlow() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const match = useAppStore((s) => s.matches.find((m) => m.id === matchId));
  const candidate = useAppStore((s) => s.candidates.find((c) => c.id === match?.candidateId));
  const report = useAppStore((s) => s.report);

  const [reason, setReason] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!reason || !match) return;
    try {
      await report(match.candidateId, reason);
    } catch (e) {
      Alert.alert("Couldn't send report", e instanceof Error ? e.message : String(e));
      return;
    }
    Alert.alert(
      'Report sent',
      "Our team will review within 24 hours. You won't see this person again.",
      [{ text: 'OK', onPress: () => router.dismissAll() }],
    );
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white font-bold text-base flex-1 text-center">Report</Text>
        <View className="w-10" />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20 }}>
        {/* Hero */}
        <View
          className="rounded-2xl p-4 mb-6 flex-row items-start"
          style={{
            backgroundColor: colors.danger + '15',
            borderWidth: 1,
            borderColor: colors.danger + '60',
          }}
        >
          <AlertTriangle color={colors.danger} size={20} style={{ marginTop: 2 }} />
          <View className="ml-3 flex-1">
            <Text className="text-white font-bold text-sm">
              Report {candidate?.name ?? 'this user'}
            </Text>
            <Text className="text-white/70 text-xs mt-1 leading-4">
              Reports are anonymous. We review within 24h. Serious cases are escalated immediately.
            </Text>
          </View>
        </View>

        <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-3">
          What's wrong?
        </Text>

        {REPORT_REASONS.map((r) => {
          const selected = reason === r;
          return (
            <Pressable
              key={r}
              onPress={() => setReason(r)}
              className="flex-row items-center p-4 mb-2 rounded-2xl"
              style={{
                backgroundColor: colors.night800,
                borderWidth: 1,
                borderColor: selected ? colors.neon500 : colors.night600,
              }}
            >
              <View
                className="w-5 h-5 rounded-full border-2 mr-3 items-center justify-center"
                style={{ borderColor: selected ? colors.neon500 : colors.night600 }}
              >
                {selected && (
                  <View
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: colors.neon500 }}
                  />
                )}
              </View>
              <Text className={`text-base font-semibold ${selected ? 'text-white' : 'text-white/70'}`}>
                {r}
              </Text>
            </Pressable>
          );
        })}

        {/* Submit */}
        <Pressable
          onPress={handleSubmit}
          disabled={!reason}
          className="mt-4"
          style={{ opacity: reason ? 1 : 0.4 }}
        >
          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 999,
              paddingVertical: 14,
              alignItems: 'center',
              shadowColor: colors.neon500,
              shadowOpacity: reason ? 0.6 : 0,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 0 },
              elevation: 8,
            }}
          >
            <View className="flex-row items-center">
              <Check color="#fff" size={16} strokeWidth={3} style={{ marginRight: 8 }} />
              <Text className="text-white font-bold text-base tracking-wider">
                Send report
              </Text>
            </View>
          </LinearGradient>
        </Pressable>

        <Text className="text-textDim text-xs text-center mt-4 leading-4 px-4">
          Sending this also unmatches and blocks them — you won't see each other again.
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}
