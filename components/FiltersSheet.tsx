import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  Switch,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { X } from 'lucide-react-native';
import { useAppStore, Filters } from '@/store/useAppStore';
import { colors, gradients } from '@/constants/theme';

interface FiltersSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Bottom-sheet filter panel. We use range presets (cheaper than a real
 * range slider, no extra dep) — taps swap between common buckets, and the
 * Apply button writes through to the store in one shot. Distance is also
 * preset-based for the same reason.
 */
export function FiltersSheet({ visible, onClose }: FiltersSheetProps) {
  const filters = useAppStore((s) => s.filters);
  const setFilters = useAppStore((s) => s.setFilters);

  const [draft, setDraft] = useState<Filters>(filters);

  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);

  const apply = () => {
    setFilters(draft);
    onClose();
  };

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
          }}
        >
          {/* Grab handle */}
          <View className="items-center pt-3 pb-1">
            <View className="w-10 h-1 rounded-full bg-night-600" />
          </View>

          {/* Header */}
          <View className="flex-row items-center justify-between px-5 py-3">
            <Text className="text-white text-xl font-black">Filters</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <X color={colors.textMuted} size={22} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 6 }}>
            {/* Age range */}
            <Section title="Age range">
              <Text className="text-white text-base mt-1">
                {draft.ageMin} – {draft.ageMax}
              </Text>
              <PresetRow
                options={[
                  { label: '18–24', min: 18, max: 24 },
                  { label: '21–28', min: 21, max: 28 },
                  { label: '25–35', min: 25, max: 35 },
                  { label: '30–45', min: 30, max: 45 },
                  { label: '40+',   min: 40, max: 60 },
                ]}
                current={`${draft.ageMin}-${draft.ageMax}`}
                onPick={(o) => setDraft({ ...draft, ageMin: o.min, ageMax: o.max })}
              />
            </Section>

            {/* Distance */}
            <Section title="Max distance">
              <Text className="text-white text-base mt-1">{draft.maxDistanceKm} km</Text>
              <PresetRow
                options={[
                  { label: '1 km',  km: 1 },
                  { label: '5 km',  km: 5 },
                  { label: '10 km', km: 10 },
                  { label: '25 km', km: 25 },
                  { label: '50 km', km: 50 },
                ]}
                current={`${draft.maxDistanceKm}`}
                onPick={(o) => setDraft({ ...draft, maxDistanceKm: o.km })}
              />
            </Section>

            {/* Online only */}
            <Section title="Online tonight">
              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-white/80 text-sm flex-1 mr-3">
                  Show only people active right now
                </Text>
                <Switch
                  value={draft.onlineOnly}
                  onValueChange={(v) => setDraft({ ...draft, onlineOnly: v })}
                  trackColor={{ false: colors.night600, true: colors.neon500 + '80' }}
                  thumbColor={draft.onlineOnly ? colors.neon500 : '#f4f3f4'}
                />
              </View>
            </Section>

            {/* Apply */}
            <Pressable onPress={apply} className="mt-6">
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  borderRadius: 999,
                  paddingVertical: 14,
                  alignItems: 'center',
                  shadowColor: colors.neon500,
                  shadowOpacity: 0.6,
                  shadowRadius: 14,
                  shadowOffset: { width: 0, height: 0 },
                  elevation: 8,
                }}
              >
                <Text className="text-white font-bold text-base tracking-wider">
                  Apply filters
                </Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="mb-6">
      <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
        {title}
      </Text>
      {children}
    </View>
  );
}

type AgePreset = { label: string; min: number; max: number };
type DistancePreset = { label: string; km: number };

function PresetRow<T extends AgePreset | DistancePreset>({
  options,
  current,
  onPick,
}: {
  options: T[];
  current: string;
  onPick: (o: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2 mt-3">
      {options.map((o) => {
        const id = 'min' in o ? `${o.min}-${o.max}` : `${o.km}`;
        const active = id === current;
        return (
          <Pressable
            key={o.label}
            onPress={() => onPick(o)}
            className={`px-4 py-2 rounded-full border ${
              active
                ? 'border-neon-500 bg-neon-500/20'
                : 'border-night-600 bg-night-800'
            }`}
            style={
              active
                ? {
                    shadowColor: colors.neon500,
                    shadowOpacity: 0.5,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 0 },
                    elevation: 4,
                  }
                : undefined
            }
          >
            <Text
              className={`text-sm font-semibold ${
                active ? 'text-neon-200' : 'text-white/70'
              }`}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
