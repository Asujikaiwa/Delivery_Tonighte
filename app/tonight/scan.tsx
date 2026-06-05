import React from 'react';
import { View, Text, Pressable, Linking } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Camera, QrCode, X } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { colors, gradients } from '@/constants/theme';

/**
 * QR scan helper. We don't ship an in-app scanner — iOS and Android phone
 * cameras already detect QR codes and will deep-link straight into
 * `app/tonight/check-in.tsx` via the `tonighte://` scheme.
 *
 * This screen exists to (a) explain how it works and (b) offer to open the
 * device camera. Cleaner UX, smaller bundle, no camera permission prompt
 * from inside the app.
 */
export default function ScanHelper() {
  return (
    <ScreenContainer>
      <View className="flex-1 px-6 pt-12">
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          className="w-10 h-10 rounded-full items-center justify-center"
          style={{ backgroundColor: colors.night800 }}
        >
          <X color="#fff" size={20} />
        </Pressable>

        <View className="flex-1 items-center justify-center" style={{ gap: 24 }}>
          <View
            className="w-32 h-32 rounded-3xl items-center justify-center"
            style={{
              backgroundColor: colors.night800,
              borderWidth: 1,
              borderColor: colors.neon500 + '60',
              shadowColor: colors.neon500,
              shadowOpacity: 0.4,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 0 },
              elevation: 10,
            }}
          >
            <QrCode color={colors.neon300} size={64} />
          </View>

          <View className="items-center" style={{ gap: 8 }}>
            <Text className="text-white text-2xl font-black text-center">
              Open your camera
            </Text>
            <Text className="text-textMuted text-base text-center px-4">
              Point your phone's camera at the QR code on the table.
              ToNighte will open and check you in automatically.
            </Text>
          </View>

          <View
            className="w-full rounded-2xl p-5"
            style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}
          >
            <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2">
              How it works
            </Text>
            <Step n={1} text="The bar puts a ToNighte QR sticker on tables and coasters." />
            <Step n={2} text="You scan it with your normal phone camera." />
            <Step n={3} text="ToNighte opens — confirm to check in." />
            <Step n={4} text="See who else is at the same venue right now." />
          </View>
        </View>

        <View style={{ paddingBottom: 24, gap: 10 }}>
          <Pressable
            onPress={() => Linking.openURL('app-settings:').catch(() => {})}
          >
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 999, paddingVertical: 14, alignItems: 'center' }}
            >
              <View className="flex-row items-center" style={{ gap: 8 }}>
                <Camera color="#fff" size={18} />
                <Text className="text-white text-base font-black">Open camera app</Text>
              </View>
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={() => router.back()}
            className="py-3 items-center"
          >
            <Text className="text-textMuted text-sm">No QR at the bar? Use GPS check-in</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <View className="flex-row mb-2.5">
      <View
        className="w-6 h-6 rounded-full items-center justify-center mr-3"
        style={{ backgroundColor: colors.neon500 + '20', borderWidth: 1, borderColor: colors.neon500 + '60' }}
      >
        <Text className="text-neon-300 text-xs font-bold">{n}</Text>
      </View>
      <Text className="text-white text-sm flex-1 leading-5">{text}</Text>
    </View>
  );
}
