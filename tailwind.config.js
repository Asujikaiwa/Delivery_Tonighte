/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // ── Night canvas ──────────────────────────────────────────────
        night: {
          950: '#07070B', // pure void — beneath all
          900: '#0D0D12', // primary background
          800: '#15151D', // elevated surfaces
          700: '#1F1F2B', // cards
          600: '#2A2A3A', // borders / dividers
        },
        // ── Neon Pink (Primary) ───────────────────────────────────────
        neon: {
          50:  '#FFE5F2',
          100: '#FFB8DC',
          200: '#FF8AC6',
          300: '#FF5CB0',
          400: '#FF2E9A',
          500: '#FF107A', // ← brand
          600: '#E60069',
          700: '#B30052',
          800: '#80003B',
          900: '#4D0024',
        },
        // ── Secondary accent ──────────────────────────────────────────
        electric: {
          400: '#7DF9FF',
          500: '#00E5FF',
          600: '#00B8D4',
        },
        plum: {
          500: '#9D00FF',
          600: '#7A00CC',
        },
        // ── Semantic ──────────────────────────────────────────────────
        success: '#00FFB2',
        danger:  '#FF3B5C',
        warning: '#FFC857',
      },
      fontFamily: {
        // Using system fonts for now — to ship Sora/Inter, install via
        // expo-font and load them in app/_layout.tsx with useFonts().
        sans: ['System'],
        display: ['System'],
      },
      borderRadius: {
        '4xl': '32px',
        '5xl': '40px',
      },
      boxShadow: {
        'neon-sm': '0 0 8px rgba(255, 16, 122, 0.45)',
        'neon':    '0 0 18px rgba(255, 16, 122, 0.65)',
        'neon-lg': '0 0 36px rgba(255, 16, 122, 0.75)',
        'electric':'0 0 18px rgba(0, 229, 255, 0.55)',
      },
    },
  },
  plugins: [],
};
