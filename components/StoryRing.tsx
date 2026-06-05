import React from 'react';
import { View, Image, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients } from '@/constants/theme';

interface StoryRingProps {
  uri: string;
  size?: number;
  hasUnseen?: boolean;
  onPress?: () => void;
}

/**
 * Avatar with a glowing brand-color ring when the person has an unseen story.
 * Tap to open the story viewer (caller wires the route).
 */
export function StoryRing({ uri, size = 64, hasUnseen = false, onPress }: StoryRingProps) {
  const ringSize = size + 6;
  return (
    <Pressable onPress={onPress} hitSlop={6}>
      <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
        {hasUnseen && (
          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              position: 'absolute',
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
            }}
          />
        )}
        <View
          style={{
            width: size, height: size, borderRadius: size / 2,
            backgroundColor: colors.night900, alignItems: 'center', justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {uri ? (
            <Image source={{ uri }} style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }} />
          ) : (
            <View style={{
              width: size - 4, height: size - 4, borderRadius: (size - 4) / 2,
              backgroundColor: colors.night700,
            }} />
          )}
        </View>
      </View>
    </Pressable>
  );
}
