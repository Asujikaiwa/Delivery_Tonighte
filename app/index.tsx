import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAuthSession } from '@/lib/useAuthSession';
import { GlowingLogo } from '@/components/GlowingLogo';
import { ScreenContainer } from '@/components/ScreenContainer';

/**
 * Entry router. Decides where to send the user based on auth state:
 *   • Still loading session → show splash logo (no flicker)
 *   • Signed in → tabs
 *   • Signed out → auth flow (splash then login)
 *
 * The splash screen at `/(auth)/splash` is still useful as a
 * brand-introduction for fresh installs — it self-routes to `/login`.
 */
export default function Index() {
  const { session, loading } = useAuthSession();

  if (loading) {
    return (
      <ScreenContainer ambient>
        <View className="flex-1 items-center justify-center">
          <GlowingLogo size="lg" />
        </View>
      </ScreenContainer>
    );
  }

  return <Redirect href={session ? '/(tabs)' : '/(auth)/splash'} />;
}
