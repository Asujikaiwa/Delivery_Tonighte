import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, Alert, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Calendar, Users, DollarSign, MapPin, Clock } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { createEvent } from '@/lib/db';
import { useAppStore } from '@/store/useAppStore';
import { feedback } from '@/lib/feedback';
import { colors, gradients } from '@/constants/theme';

const DURATIONS_HRS = [2, 3, 4, 6];
const CAPACITIES = [20, 50, 100, 200, 500];
const QUICK_START = [30, 60, 120, 180]; // minutes from now

function defaultWhen(): Date {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(Math.round(d.getMinutes() / 15) * 15, 0, 0);
  return d;
}

export default function NewEvent() {
  const currentVenue = useAppStore((s) => s.currentVenue);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState<Date>(defaultWhen());
  const [durationHrs, setDurationHrs] = useState(3);
  const [capacity, setCapacity] = useState(50);
  const [priceStr, setPriceStr] = useState('15');
  const [busy, setBusy] = useState(false);

  const ends = new Date(when.getTime() + durationHrs * 60 * 60 * 1000);
  const priceCents = Math.round((parseFloat(priceStr || '0') || 0) * 100);

  const submit = async () => {
    const t = title.trim();
    if (!t) return Alert.alert('Title needed', 'Give your event a one-line title.');
    if (priceCents < 0 || priceCents > 100000) {
      return Alert.alert('Invalid price', 'Set between $0 (free) and $1000.');
    }
    setBusy(true);
    try {
      feedback.bump();
      await createEvent({
        venueId: currentVenue?.id ?? null,
        title: t,
        when: when.toISOString(),
        ends: ends.toISOString(),
        priceCents,
        capacity,
        description: description.trim(),
      });
      Alert.alert('Event posted 🎟', 'Your event is live. Buyers will see it under Upcoming.');
      router.back();
    } catch (e) {
      Alert.alert("Couldn't create event", e instanceof Error ? e.message : String(e));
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
        <Text className="text-white text-base font-bold flex-1 text-center">Host an event</Text>
        <Pressable onPress={submit} disabled={busy}>
          <Text className="text-neon-300 font-bold" style={{ opacity: busy ? 0.4 : 1 }}>{busy ? '…' : 'Post'}</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 80 }}>
          {currentVenue ? (
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <MapPin color={colors.neon300} size={14} />
              <Text className="text-textMuted text-sm">At {currentVenue.name}</Text>
            </View>
          ) : (
            <Text className="text-textMuted text-sm">Tip: check in at a venue first to anchor your event there.</Text>
          )}

          <Field label="Title">
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Wednesday Whiskey Night — live DJ"
              placeholderTextColor={colors.textDim}
              maxLength={80}
              style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}
            />
          </Field>

          <Field label="Details (optional)">
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="DJ from 10pm, dress code = stylish casual. Drinks not included."
              placeholderTextColor={colors.textDim}
              multiline
              maxLength={500}
              style={{ color: '#fff', fontSize: 15, minHeight: 80 }}
            />
            <Text className="text-textDim text-xs text-right">{description.length}/500</Text>
          </Field>

          <Field label="Start time">
            <View className="flex-row items-center" style={{ gap: 8 }}>
              <Clock color={colors.neon300} size={16} />
              <Text className="text-white text-lg font-bold">
                {when.toLocaleString()}
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 10 }}>
              {QUICK_START.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setWhen(new Date(Date.now() + m * 60 * 1000))}
                  className="px-3 py-2 rounded-full"
                  style={{ backgroundColor: colors.night700, borderWidth: 1, borderColor: colors.night600 }}
                >
                  <Text className="text-white text-xs font-bold">in {m < 60 ? `${m}m` : `${m / 60}h`}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Field>

          <Field label="Duration">
            <View className="flex-row" style={{ gap: 8 }}>
              {DURATIONS_HRS.map((h) => {
                const active = durationHrs === h;
                return (
                  <Pressable
                    key={h}
                    onPress={() => setDurationHrs(h)}
                    className="flex-1 py-3 rounded-xl items-center"
                    style={{
                      backgroundColor: active ? colors.neon500 + '22' : colors.night700,
                      borderWidth: 1, borderColor: active ? colors.neon500 : colors.night600,
                    }}
                  >
                    <Text className="text-white font-bold">{h}h</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text className="text-textDim text-xs mt-2">Ends at {ends.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          </Field>

          <Field label="Capacity">
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {CAPACITIES.map((n) => {
                const active = capacity === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setCapacity(n)}
                    className="px-4 py-2 rounded-full flex-row items-center"
                    style={{
                      backgroundColor: active ? colors.neon500 + '22' : colors.night700,
                      borderWidth: 1, borderColor: active ? colors.neon500 : colors.night600,
                      gap: 4,
                    }}
                  >
                    <Users color={active ? colors.neon300 : colors.textMuted} size={12} />
                    <Text className="text-white text-sm font-bold">{n}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>

          <Field label="Ticket price">
            <View className="flex-row items-center" style={{ gap: 8 }}>
              <DollarSign color={colors.neon300} size={18} />
              <TextInput
                value={priceStr}
                onChangeText={setPriceStr}
                placeholder="0 = free"
                placeholderTextColor={colors.textDim}
                keyboardType="decimal-pad"
                style={{ color: '#fff', fontSize: 24, fontWeight: '800', flex: 1 }}
              />
            </View>
            <Text className="text-textDim text-xs mt-1">
              You get 80% of every ticket. ToNighte keeps 20% to cover payments & moderation.
            </Text>
          </Field>

          <View
            className="rounded-2xl p-4 flex-row items-center"
            style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600, gap: 10 }}
          >
            <Calendar color={colors.neon300} size={20} />
            <View className="flex-1">
              <Text className="text-white font-bold">Estimated revenue</Text>
              <Text className="text-textMuted text-xs mt-0.5">
                If sold out · gross ${(priceCents * capacity / 100).toFixed(2)} → you net ${(priceCents * capacity * 0.8 / 100).toFixed(2)}
              </Text>
            </View>
          </View>

          <Pressable onPress={submit} disabled={busy} className="mt-2">
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 999, paddingVertical: 16, alignItems: 'center',
                opacity: busy ? 0.6 : 1,
                shadowColor: colors.neon500, shadowOpacity: 0.55,
                shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10,
              }}
            >
              <Text className="text-white font-black tracking-wide">{busy ? 'Posting…' : 'Post event'}</Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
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
