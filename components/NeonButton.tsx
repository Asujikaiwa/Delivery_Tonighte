import React from 'react';
import { Pressable, Text, View, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients } from '@/constants/theme';

type Variant = 'primary' | 'ghost' | 'outline';

interface NeonButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

/**
 * The brand CTA. Primary variant uses a pink→purple gradient with a soft
 * neon halo; ghost/outline variants keep weight off the screen so we can
 * preserve a clear visual hierarchy with one hero action per screen.
 */
export function NeonButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  fullWidth = true,
}: NeonButtonProps) {
  const isPrimary = variant === 'primary';
  const isOutline = variant === 'outline';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={fullWidth ? 'w-full' : ''}
      style={({ pressed }) => [
        { opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        isPrimary && {
          shadowColor: colors.neon500,
          shadowOpacity: 0.7,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 0 },
          elevation: 12,
        },
      ]}
    >
      {isPrimary ? (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="rounded-pill px-6 py-4 items-center justify-center flex-row"
          style={{ borderRadius: 999 }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              {icon}
              <Text className="text-white font-display text-base font-bold tracking-wide">
                {label}
              </Text>
            </>
          )}
        </LinearGradient>
      ) : (
        <View
          className={`px-6 py-4 items-center justify-center flex-row rounded-full ${
            isOutline ? 'border border-neon-500/60 bg-neon-500/5' : 'bg-night-700'
          }`}
        >
          {icon}
          <Text
            className={`font-display text-base font-semibold tracking-wide ${
              isOutline ? 'text-neon-300' : 'text-white'
            }`}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
