import { Stack } from 'expo-router';

/** Profile sub-routes (edit, preview). Modal animation for both. */
export default function ProfileLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0D0D12' },
        presentation: 'modal',
        animation: 'slide_from_bottom',
      }}
    />
  );
}
