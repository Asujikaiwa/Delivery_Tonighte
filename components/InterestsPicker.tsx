import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Check } from 'lucide-react-native';
import { INTEREST_OPTIONS } from '@/store/useAppStore';
import { colors } from '@/constants/theme';

interface InterestsPickerProps {
  selected: string[];
  onToggle: (id: string) => void;
  /** Soft cap — UI grays out non-selected pills once reached. */
  max?: number;
}

/**
 * A pill grid for picking up to N interests. Selected pills get the brand
 * fill + glow; non-selected pills stay outlined. Once the cap is hit, we
 * dim unselected pills (but still let the user tap selected ones to remove).
 */
export function InterestsPicker({ selected, onToggle, max = 8 }: InterestsPickerProps) {
  const atCap = selected.length >= max;

  return (
    <View>
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
          Interests
        </Text>
        <Text className="text-textDim text-xs">
          {selected.length} / {max}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="flex-row flex-wrap gap-2">
          {INTEREST_OPTIONS.map((option) => {
            const isOn = selected.includes(option);
            const dim = atCap && !isOn;
            return (
              <Pressable
                key={option}
                onPress={() => onToggle(option)}
                disabled={dim}
                style={({ pressed }) => ({ opacity: dim ? 0.3 : pressed ? 0.7 : 1 })}
              >
                <View
                  className={`flex-row items-center px-3 py-2 rounded-full border ${
                    isOn
                      ? 'border-neon-500 bg-neon-500/20'
                      : 'border-night-600 bg-night-800'
                  }`}
                  style={
                    isOn
                      ? {
                          shadowColor: colors.neon500,
                          shadowOpacity: 0.5,
                          shadowRadius: 10,
                          shadowOffset: { width: 0, height: 0 },
                          elevation: 6,
                        }
                      : undefined
                  }
                >
                  {isOn && <Check color={colors.neon300} size={12} style={{ marginRight: 4 }} />}
                  <Text
                    className={`text-sm font-semibold ${
                      isOn ? 'text-neon-200' : 'text-white/80'
                    }`}
                  >
                    {option}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
