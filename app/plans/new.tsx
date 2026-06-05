import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Clock, MapPin, Users, Lock, Globe } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { createPlan } from '@/lib/db';
import { useAppStore } from '@/store/useAppStore';
import { feedback } from '@/lib/feedback';
import type { PlanVisibility } from '@/lib/database.types';
import { colors, gradients } from '@/constants/theme';

/** Round to the next 15 minutes, default ahead by 2 hours. */
function defaultWhen(): Date {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  d.setMinutes(Math.round(d.getMinutes() / 15) * 15, 0, 0);
  return d;
}

const QUICK_TIMES = [30, 60, 90, 120, 180, 240];

const VISIBILITIES: { id: PlanVisibility; label: string; Icon: typeof Lock; sub: string }[] = [
  { id: 'matches', label: 'My matches', Icon: Lock, sub: 'Only people you matched with see this' },
  { id: 'venue', label: 'Everyone at the venue', Icon: MapPin, sub: 'All checked-in users at the same bar' },
  { id: 'public', label: 'Anyone on ToNighte', Icon: Globe, sub: 'Visible to everyone in your city' },
];

export default function NewPlan() {
  const currentVenue = useAppStore((s) => s.currentVenue);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState<Date>(defaultWhen());
  const [maxAttendees, setMaxAttendees] = useState(6);
  const [visibility, setVisibility] = useState<PlanVisibility>('matches');
  const [busy, setBusy] = useState(false);

  const bumpWhen = (minutes: number) =>
    setWhen(new Date(Date.now() + minutes * 60 * 1000));

  const submit = async () => {
    const t = title.trim();
    if (!t) return Alert.alert('Title needed', 'Give your plan a one-line title.');
    setBusy(true);
    try {
      feedback.bump();
      await createPlan({
        venueId: currentVenue?.id ?? null,
        title: t,
        when: when.toISOString(),
        description: description.trim(),
        maxAttendees,
        visibility,
      });
      router.back();
    } catch (e) {
      Alert.alert("Couldn't create plan", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white text-base font-bold flex-1 text-center">New plan</Text>
        <Pressable onPress={submit} disabled={busy}>
          <Text className="text-neon-300 text-base font-bold" style={{ opacity: busy ? 0.5 : 1 }}>
            {busy ? '…' : 'Post'}
          </Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 80 }}>
          {/* Venue */}
          {currentVenue ? (
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <MapPin color={colors.neon300} size={14} />
              <Text className="text-textMuted text-sm">At {currentVenue.name}</Text>
            </View>
          ) : (
            <Text className="text-textMuted text-sm">
              Tip: check in at a venue first so your plan auto-anchors there.
            </Text>
          )}

          {/* Title */}
          <Field label="What's the plan?">
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Cocktails at Sing Sing — front bar"
              placeholderTextColor={colors.textDim}
              maxLength={80}
              style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}
            />
          </Field>

          {/* Description */}
          <Field label="Anything to add? (optional)">
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Drinks first then maybe dance floor. Friendly group, easy vibe."
              placeholderTextColor={colors.textDim}
              maxLength={280}
              multiline
              style={{ color: '#fff', fontSize: 15, minHeight: 80 }}
            />
            <Text className="text-textDim text-xs text-right">{description.length}/280</Text>
          </Field>

          {/* When */}
          <Field label="When">
            <View className="flex-row items-center" style={{ gap: 8 }}>
              <Clock color={colors.neon300} size={16} />
              <Text className="text-white text-lg font-bold">
                {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                {' '}
                <Text className="text-textMuted text-sm font-normal">
                  ({minutesFromNow(when)} from now)
                </Text>
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
              {QUICK_TIMES.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => bumpWhen(m)}
                  className="px-3 py-2 rounded-full"
                  style={{ backgroundColor: colors.night700, borderWidth: 1, borderColor: colors.night600 }}
                >
                  <Text className="text-white text-xs font-bold">in {humanMinutes(m)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Field>

          {/* Max attendees */}
          <Field label="Max attendees">
            <View className="flex-row items-center" style={{ gap: 14 }}>
              <Pressable
                onPress={() => setMaxAttendees(Math.max(2, maxAttendees - 1))}
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.night700 }}
              >
                <Text className="text-white text-lg font-black">−</Text>
              </Pressable>
              <View className="flex-row items-center" style={{ gap: 6 }}>
                <Users color={colors.neon300} size={16} />
                <Text className="text-white text-xl font-black">{maxAttendees}</Text>
              </View>
              <Pressable
                onPress={() => setMaxAttendees(Math.min(50, maxAttendees + 1))}
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.night700 }}
              >
                <Text className="text-white text-lg font-black">+</Text>
              </Pressable>
            </View>
          </Field>

          {/* Visibility */}
          <Field label="Who can see this">
            <View style={{ gap: 6 }}>
              {VISIBILITIES.map(({ id, label, sub, Icon }) => {
                const active = visibility === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setVisibility(id)}
                    className="rounded-xl p-3 flex-row items-center"
                    style={{
                      backgroundColor: active ? colors.neon500 + '15' : colors.night700,
                      borderWidth: 1,
                      borderColor: active ? colors.neon500 : colors.night600,
                      gap: 10,
                    }}
                  >
                    <Icon color={active ? colors.neon300 : colors.textMuted} size={18} />
                    <View className="flex-1">
                      <Text className="text-white font-bold text-sm">{label}</Text>
                      <Text className="text-textMuted text-xs mt-0.5">{sub}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Field>
        </ScrollView>
      </KeyboardAvoidingView>

      <View className="px-4 pb-6 pt-2" style={{ backgroundColor: colors.night900 }}>
        <Pressable onPress={submit} disabled={busy}>
          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 999,
              paddingVertical: 14,
              alignItems: 'center',
              opacity: busy ? 0.6 : 1,
              shadowColor: colors.neon500, shadowOpacity: 0.5,
              shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8,
            }}
          >
            <Text className="text-white font-black tracking-wide">{busy ? 'Posting…' : 'Post plan'}</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2 px-1">{label}</Text>
      <View className="rounded-2xl p-3" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
        {children}
      </View>
    </View>
  );
}

function minutesFromNow(d: Date): string {
  const diff = Math.max(0, Math.round((d.getTime() - Date.now()) / 60000));
  return humanMinutes(diff);
}
function humanMinutes(m: number): string {
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h}h` : `${h}h ${r}m`;
}
