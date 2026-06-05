/**
 * Theme tokens — single source of truth for colors used outside of
 * NativeWind className strings (e.g. inside Reanimated styles, gradients,
 * SVG fills). Keep these in sync with tailwind.config.js.
 */

export const colors = {
  // backgrounds
  night950: '#07070B',
  night900: '#0D0D12',
  night800: '#15151D',
  night700: '#1F1F2B',
  night600: '#2A2A3A',

  // brand
  neon500: '#FF107A',
  neon400: '#FF2E9A',
  neon300: '#FF5CB0',

  // accents
  electric500: '#00E5FF',
  plum500: '#9D00FF',

  // text
  white: '#FFFFFF',
  textMuted: '#A1A1B5',
  textDim: '#6B6B82',

  // semantic
  success: '#00FFB2',
  warning: '#FFB400',
  danger: '#FF3B5C',
} as const;

export const gradients = {
  /** The signature ToNighte sunset — pink → purple. */
  brand: [colors.neon500, colors.plum500] as const,
  /** Card overlay so text stays legible on top of photos. */
  photoOverlay: ['transparent', 'rgba(7,7,11,0.92)'] as const,
  /** Background ambient — top-left pink → bottom-right deep night. */
  ambient: ['#1A0A18', colors.night900, '#0A0E1A'] as const,
} as const;

export const radii = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const shadows = {
  neon: {
    shadowColor: colors.neon500,
    shadowOpacity: 0.65,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    elevation: 14,
  },
  electric: {
    shadowColor: colors.electric500,
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
} as const;
