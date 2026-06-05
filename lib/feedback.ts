/**
 * Tiny wrapper around expo-haptics so callsites read like English:
 *   feedback.tap()   feedback.match()   feedback.wave()
 *
 * Haptics are silent on web and on devices that don't support them.
 */
import * as Haptics from 'expo-haptics';

export const feedback = {
  /** Subtle tap — used for swipe ack, button press. */
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  /** Medium tap — used for super-like, send wave, send message. */
  bump: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  /** Heavy / success pulse — used for a new match. */
  match: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  /** Warning pulse — used for errors, blocked actions. */
  warn: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
  /** Wave / nudge — light + delayed medium. */
  wave: async () => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}), 120);
    } catch { /* ignore */ }
  },
};
