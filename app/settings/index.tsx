import React from 'react';
import { View, Text, ScrollView, Pressable, Switch, Alert } from 'react-native';
import { router } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  BadgeCheck,
  Bell,
  Lock,
  HelpCircle,
  LogOut,
  Trash2,
  Sparkles,
} from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useAppStore } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

/**
 * Settings hub. Groups settings by intent — Profile state, Privacy &
 * notifications, Premium, Support, and Account (destructive at the bottom).
 * Most rows route to sub-screens or open OS-level prompts.
 */
export default function Settings() {
  const me = useAppStore((s) => s.me);
  const setPaused = useAppStore((s) => s.setPaused);
  const setPremium = useAppStore((s) => s.setPremium);

  if (!me) return null;

  const confirmCancelPremium = () => {
    Alert.alert(
      'Cancel ToNighte Glow?',
      'You can resubscribe anytime. Your perks stay active until the end of the billing period.',
      [
        { text: 'Keep Glow', style: 'cancel' },
        { text: 'Cancel', style: 'destructive', onPress: () => setPremium(false).catch(() => {}) },
      ],
    );
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white font-bold text-base flex-1 text-center">Settings</Text>
        <View className="w-10" />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Profile state */}
        <Group title="Profile state">
          <ToggleRow
            icon={Pause}
            label="Pause my profile"
            sublabel={
              me.paused
                ? "You're hidden from the deck. Matches can still message you."
                : 'Hide my profile from the deck without losing matches.'
            }
            value={me.paused}
            onValueChange={(v) => setPaused(v).catch(() => {})}
          />
          <Row
            icon={BadgeCheck}
            iconColor={me.verified ? colors.electric500 : colors.textMuted}
            label={me.verified ? 'Verified ✓' : 'Get verified'}
            sublabel={
              me.verified
                ? 'Your photos are confirmed by our team.'
                : 'A blue checkmark on your card. Takes 30 seconds.'
            }
            onPress={() => router.push('/settings/verification')}
          />
        </Group>

        {/* Premium */}
        <Group title="Premium">
          {me.is_premium ? (
            <Row
              icon={Sparkles}
              iconColor={colors.neon300}
              label="Manage ToNighte Glow"
              sublabel="You're a Glow member. Cancel or change plan."
              onPress={confirmCancelPremium}
            />
          ) : (
            <Row
              icon={Sparkles}
              iconColor={colors.neon300}
              label="Get ToNighte Glow"
              sublabel="See who liked you, more super likes, undo, and boosts."
              onPress={() => router.push('/paywall')}
            />
          )}
        </Group>

        {/* Notifications & privacy */}
        <Group title="Privacy & notifications">
          <Row icon={Bell} label="Notifications" sublabel="Matches, messages, super likes." onPress={() => {}} />
          <Row icon={Lock} label="Privacy controls" sublabel="Distance display, photo visibility, blocked users." onPress={() => {}} />
        </Group>

        {/* Support */}
        <Group title="Support">
          <Row icon={HelpCircle} label="Help center" sublabel="FAQs and contact." onPress={() => {}} />
        </Group>

        {/* Account */}
        <Group title="Account">
          <Row
            icon={LogOut}
            iconColor={colors.textMuted}
            label="Sign out"
            onPress={() =>
              Alert.alert('Sign out?', '', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign out', style: 'destructive', onPress: () => router.replace('/(auth)/login') },
              ])
            }
          />
          <Row
            icon={Trash2}
            iconColor={colors.danger}
            label="Delete account"
            destructive
            onPress={() =>
              Alert.alert(
                'Delete account?',
                'This permanently removes your profile, matches, and chats. Cannot be undone.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => router.replace('/(auth)/login') },
                ],
              )
            }
          />
        </Group>

        <Text className="text-textDim text-xs text-center mt-6">
          ToNighte · v1.0.0
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}

// ─── Building blocks ─────────────────────────────────────────────────

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="mb-5">
      <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">
        {title}
      </Text>
      <View
        className="rounded-2xl overflow-hidden"
        style={{
          backgroundColor: colors.night800,
          borderWidth: 1,
          borderColor: colors.night600,
        }}
      >
        {children}
      </View>
    </View>
  );
}

// Lucide icons forwardRef-typed with optional color/size — accept any
// component that takes those props (covers all lucide-react-native exports).
// Lucide icons are ForwardRefExoticComponent — ComponentType<any> is the
// least-fussy supertype that still accepts color/size prop spread.
type IconLike = React.ComponentType<any>;

interface RowBaseProps {
  icon: IconLike;
  iconColor?: string;
  label: string;
  sublabel?: string;
  destructive?: boolean;
}

function Row({
  icon: Icon,
  iconColor = colors.textMuted,
  label,
  sublabel,
  destructive = false,
  onPress,
}: RowBaseProps & { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: 0.5,
        borderBottomColor: colors.night600,
        backgroundColor: pressed ? colors.night700 : 'transparent',
      })}
    >
      <Icon color={iconColor} size={20} />
      <View className="flex-1 ml-3">
        <Text
          className={`text-base font-semibold ${
            destructive ? 'text-danger' : 'text-white'
          }`}
        >
          {label}
        </Text>
        {sublabel && (
          <Text className="text-textMuted text-xs mt-0.5 leading-4">{sublabel}</Text>
        )}
      </View>
      <ChevronRight color={colors.textDim} size={18} />
    </Pressable>
  );
}

function ToggleRow({
  icon: Icon,
  iconColor = colors.textMuted,
  label,
  sublabel,
  value,
  onValueChange,
}: RowBaseProps & { value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <View
      className="flex-row items-center px-4 py-3.5"
      style={{ borderBottomWidth: 0.5, borderBottomColor: colors.night600 }}
    >
      <Icon color={iconColor} size={20} />
      <View className="flex-1 ml-3 mr-3">
        <Text className="text-white text-base font-semibold">{label}</Text>
        {sublabel && (
          <Text className="text-textMuted text-xs mt-0.5 leading-4">{sublabel}</Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.night600, true: colors.neon500 + '80' }}
        thumbColor={value ? colors.neon500 : '#f4f3f4'}
        ios_backgroundColor={colors.night700}
      />
    </View>
  );
}
