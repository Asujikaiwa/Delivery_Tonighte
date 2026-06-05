import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Share, Alert, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Gift, Share2, Copy, Crown } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from '@/lib/supabase';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

interface Reward {
  referred_id: string;
  referred_name: string;
  granted_at: string;
}

export default function Refer() {
  const me = useAppStore((s) => s.me);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const code = me?.referral_code ?? '';
  const link = code ? `tonighte://refer?code=${code}` : '';
  const message = `Use my code ${code} on ToNighte and we both light up tonight 🌃✨\n${link}`;

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc('get_my_referrals');
      if (data) setRewards(data as Reward[]);
    })();
  }, []);

  const copy = async () => {
    await Clipboard.setStringAsync(code);
    feedback.tap();
    Alert.alert('Copied', `Code ${code} copied to clipboard.`);
  };

  const share = async () => {
    try {
      await Share.share({ message });
    } catch { /* ignore */ }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white text-base font-bold flex-1 text-center">Refer & Earn</Text>
        <View className="w-10" />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}>
        <View className="items-center mt-2">
          <Gift color={colors.neon300} size={52} />
          <Text className="text-white text-3xl font-black mt-3 text-center">
            Get 1 month free
          </Text>
          <Text className="text-textMuted text-center text-base mt-2 max-w-[300px]">
            For every friend who joins with your code, you get 1 month of Glow+ free. Up to 3 rewards every 30 days.
          </Text>
        </View>

        {/* Code card */}
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 24, padding: 22, alignItems: 'center',
            shadowColor: colors.neon500, shadowOpacity: 0.55,
            shadowRadius: 20, shadowOffset: { width: 0, height: 0 }, elevation: 12,
          }}
        >
          <Text className="text-white opacity-80 text-xs font-bold tracking-widest uppercase">Your code</Text>
          <Text className="text-white text-5xl font-black tracking-widest mt-2">{code || '——'}</Text>
          <Pressable onPress={copy} className="mt-3 flex-row items-center" hitSlop={8}>
            <Copy color="#fff" size={14} />
            <Text className="text-white ml-2 text-sm font-bold">Copy code</Text>
          </Pressable>
        </LinearGradient>

        <Pressable onPress={share}>
          <LinearGradient
            colors={[colors.night800, colors.night700]}
            style={{
              borderRadius: 999, paddingVertical: 14, alignItems: 'center',
              flexDirection: 'row', justifyContent: 'center', gap: 8,
              borderWidth: 1, borderColor: colors.neon500,
            }}
          >
            <Share2 color={colors.neon300} size={18} />
            <Text className="text-white font-black tracking-wide">Share with friends</Text>
          </LinearGradient>
        </Pressable>

        <View>
          <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-3 px-1">
            Your referrals · {rewards.length}
          </Text>
          {rewards.length === 0 ? (
            <Text className="text-textMuted text-sm px-1">
              No one used your code yet. Share it on Instagram, Line, or just text it.
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {rewards.map((r) => (
                <View
                  key={r.referred_id}
                  className="rounded-2xl p-3 flex-row items-center"
                  style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600, gap: 10 }}
                >
                  <Crown color={colors.neon300} size={20} />
                  <View className="flex-1">
                    <Text className="text-white font-bold">{r.referred_name}</Text>
                    <Text className="text-textMuted text-xs">+1 month Glow+ · {new Date(r.granted_at).toLocaleDateString()}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
