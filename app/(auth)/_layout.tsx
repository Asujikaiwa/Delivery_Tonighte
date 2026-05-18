import { Stack } from 'expo-router';

/**
 * Auth-group layout — stacks splash + login with no header.
 * Required so Expo Router (with typedRoutes enabled) doesn't choke on
 * the group folder.
 */
export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0D0D12' },
      }}
    />
  );
}
