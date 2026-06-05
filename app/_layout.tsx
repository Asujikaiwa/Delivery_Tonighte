import '../global.css';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthSession } from '@/lib/useAuthSession';
import { useAppStore } from '@/store/useAppStore';
import { subscribeNewMatches } from '@/lib/realtime';

/**
 * Root layout.
 *
 * `GestureHandlerRootView` is required at the top of the tree for
 * react-native-gesture-handler / Reanimated swipe gestures.
 *
 * `AuthBridge` couples Supabase session to the Zustand store: when the user
 * signs in, we hydrate the store (profile + matches + deck) and open a
 * realtime subscription to new matches. When they sign out, we reset state.
 */
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0D0D12' }}>
      <SafeAreaProvider>
        <AuthBridge />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#0D0D12' },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="tonight" />
          <Stack.Screen name="admirers" />
          <Stack.Screen name="store" />
          <Stack.Screen name="tip" />
          <Stack.Screen name="events" />
          <Stack.Screen name="refer" />
          <Stack.Screen name="gift" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="plans" />
          <Stack.Screen name="stories/[userId]" options={{ animation: 'fade', presentation: 'modal' }} />
          <Stack.Screen name="profile" />
          <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="report" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AuthBridge() {
  const { user } = useAuthSession();
  const hydrate = useAppStore((s) => s.hydrate);
  const ingestMatch = useAppStore((s) => s.ingestMatch);

  useEffect(() => {
    if (!user) return;
    hydrate(user.id).catch((e) => {
      // eslint-disable-next-line no-console
      console.warn('[hydrate] failed', e);
    });

    const channel = subscribeNewMatches(user.id, ingestMatch);
    return () => {
      channel.unsubscribe();
    };
  }, [user, hydrate, ingestMatch]);

  return null;
}
