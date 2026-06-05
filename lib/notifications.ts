/**
 * Push notification setup using expo-notifications.
 *
 * On app foreground we:
 *   1. Ask the user for notification permission (one-time)
 *   2. Fetch an Expo push token (it's stable per install)
 *   3. Persist it to profiles.expo_push_token via `register_push_token` RPC
 *
 * A Supabase Edge Function (`notify_event`) reads these tokens and POSTs to
 * https://exp.host/--/api/v2/push/send when:
 *   - A match is created      (trigger on `matches` INSERT)
 *   - A message is sent       (trigger on `messages` INSERT, ignore sender)
 *   - A wave is received      (trigger on `waves`    INSERT, ignore sender)
 *
 * That function isn't shipped here — see docs/SCALING.md §5 for the recipe.
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { registerPushToken } from './db';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Register the device for push notifications. Safe to call repeatedly —
 * Expo returns the same token until the install is uninstalled or the
 * permission is revoked.
 *
 * Returns `null` if the device can't receive push (e.g. simulator without
 * dev client) so callers can fail silently.
 */
export async function setupPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) return null;

  let status = (await Notifications.getPermissionsAsync()).status;
  if (status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    status = req.status;
  }
  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'ToNighte',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF107A',
    });
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants.easConfig as { projectId?: string } | undefined)?.projectId;

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    if (token) {
      await registerPushToken(token).catch(() => {});
    }
    return token ?? null;
  } catch {
    return null;
  }
}
