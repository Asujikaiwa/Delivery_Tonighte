import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { gradients } from '@/constants/theme';

interface ScreenContainerProps {
  children: React.ReactNode;
  /** When true, draws the ambient pink→night gradient behind the screen. */
  ambient?: boolean;
  /** Disables SafeAreaView padding (e.g. for fullscreen camera views). */
  edgeToEdge?: boolean;
}

/**
 * Every screen wraps in this container so that the dark theme + status bar
 * style are applied consistently. Ambient mode adds the brand gradient,
 * which we reserve for hero screens (Onboarding, empty states).
 */
export function ScreenContainer({
  children,
  ambient = false,
  edgeToEdge = false,
}: ScreenContainerProps) {
  const Wrapper = edgeToEdge ? View : SafeAreaView;

  return (
    <Wrapper style={{ flex: 1, backgroundColor: '#0D0D12' }}>
      <StatusBar style="light" />
      {ambient && (
        <LinearGradient
          colors={gradients.ambient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
        />
      )}
      {children}
    </Wrapper>
  );
}
