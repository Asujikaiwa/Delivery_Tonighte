import { Stack } from 'expo-router';

export default function ReportLayout() {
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
