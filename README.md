# ToNighte 💗

> *Light up the night.* — A nightlife-themed dating app built with Expo + NativeWind.

---

## ✨ Features

### Phase 1 — MVP
- **Onboarding** — animated glowing logo splash → OAuth picker (Apple / phone)
- **Discover (SwipeDeck)** — gesture-driven card stack with rotation, neon-pink glow on right-swipe, LIGHT UP / PASS stamps, haptics
- **Match Modal** — fullscreen celebration with pulsing halo + dual avatars
- **Matches list** — "New tonight" carousel + conversations with unread badges
- **Chat (basic)** — neon pink bubbles, online halo, keyboard-avoiding composer
- **Profile** — gradient avatar frame, stats grid, premium upsell card

### Phase 2 — Features
**🅰️ Profile MVP**
- Edit profile (name, age, city, bio) with draft state
- Photo gallery (up to 6 photos, tap-to-cover, stock-photo picker stub)
- Interests picker (multi-select pills, 8-pill cap)
- **Preview mode** — see your own card the way strangers see it

**🅱️ Discovery+**
- **Super Like (★)** — daily quota, badge counter, 85% match rate
- **Undo (↶)** — premium-only, gates to paywall when free
- **Filters sheet** — bottom-sheet panel with age range, distance, online-only
- **Boost** — 30-min profile push with live countdown banner

**🅴 Monetization**
- **Paywall** — 3-tier pricing (12mo / 6mo / 1mo), perk grid, gradient CTA
- **Premium gating** — Super Like quota, Undo, Boost all route to paywall when free
- Mock subscription flips `me.isPremium` flag

**🅲 Chat++**
- **Typing indicator** — 3-dot bounce animation
- **Icebreaker sheet** — curated prompts, one-tap send
- **Photo messages** — stock-photo stub, image bubble rendering
- **Read receipts** — single check (delivered) / double check (seen)
- **Unmatch + Report** — from header menu

**🅳 Safety**
- **Report flow** — reason picker, auto-blocks + unmatches
- **Settings hub** — profile state, premium management, privacy, account
- **Pause profile** — hide from deck without losing matches
- **Verification** — 3-step UI (intro → scanning → done), adds blue badge

---

## 🗂 Directory structure

```
ToNighte/
├── app/                          ← Expo Router file-based routes
│   ├── _layout.tsx               Root stack
│   ├── index.tsx                 Entry redirect
│   │
│   ├── (auth)/
│   │   ├── _layout.tsx
│   │   ├── splash.tsx
│   │   └── login.tsx
│   │
│   ├── (tabs)/
│   │   ├── _layout.tsx           Bottom tabs
│   │   ├── index.tsx             ⭐ SwipeDeck (Super Like, Undo, Filters, Boost)
│   │   ├── matches.tsx
│   │   └── profile.tsx
│   │
│   ├── chat/
│   │   └── [id].tsx              Chat (typing, photos, icebreakers, unmatch)
│   │
│   ├── profile/                  Profile sub-flow (modals)
│   │   ├── _layout.tsx
│   │   ├── edit.tsx              Edit form
│   │   └── preview.tsx           Self-preview
│   │
│   ├── paywall.tsx               ⭐ ToNighte Glow paywall
│   │
│   ├── settings/                 Settings sub-flow
│   │   ├── _layout.tsx
│   │   ├── index.tsx
│   │   └── verification.tsx      Photo verification flow
│   │
│   └── report/                   Report flow (modal)
│       ├── _layout.tsx
│       └── [matchId].tsx
│
├── components/                   ← Reusable UI building blocks
│   ├── ScreenContainer.tsx
│   ├── NeonButton.tsx
│   ├── GlowingLogo.tsx
│   ├── GlowAvatar.tsx
│   ├── SwipeCard.tsx             ⭐ Reanimated swipe card
│   ├── MatchModal.tsx            "It's a match!" celebration
│   ├── FiltersSheet.tsx          Bottom-sheet filter panel
│   ├── BoostBanner.tsx           Active-boost countdown
│   ├── PhotoGallery.tsx          2-col gallery editor
│   ├── InterestsPicker.tsx       Multi-select pill grid
│   ├── TypingIndicator.tsx       3-dot bounce
│   └── IcebreakerSheet.tsx       Prompt picker
│
├── store/
│   └── useAppStore.ts            Zustand: me, matches, messages, filters,
│                                 history, premium, blocked, all actions
│
├── constants/
│   └── theme.ts                  Colors, gradients, shadows
│
├── tailwind.config.js
├── global.css
├── babel.config.js
├── metro.config.js
├── app.json
├── tsconfig.json
└── package.json
```

---

## 🚀 Getting started

```bash
cd ToNighte
npm install
npx expo start --lan        # then press a (Android) or i (iOS)
```

**Tested on:** Expo SDK 51, RN 0.74.5, NativeWind 4, Reanimated 3.10.1.
- Requires `react-native-worklets@0.3.0` (installed with `--legacy-peer-deps`).
- `babel.config.js` uses `react-native-reanimated/plugin` (not worklets/plugin — that mismatch caused us pain).

---

## 🎨 Design tokens

| Token             | Hex        | Use                          |
| ----------------- | ---------- | ---------------------------- |
| `night-900`       | `#0D0D12`  | Primary background           |
| `night-800`       | `#15151D`  | Elevated surfaces            |
| `night-700`       | `#1F1F2B`  | Cards / incoming bubbles     |
| `neon-500`        | `#FF107A`  | **Brand — CTAs, glows**      |
| `neon-300`        | `#FF5CB0`  | Accent text                  |
| `plum-500`        | `#9D00FF`  | Gradient stop 2              |
| `electric-500`    | `#00E5FF`  | Secondary accent / verified  |
| `warning`         | `#FFC857`  | Super Like / boost CTAs      |
| `danger`          | `#FF3B5C`  | Destructive (report, delete) |

Shadow utilities: `shadow-neon-sm`, `shadow-neon`, `shadow-neon-lg`, `shadow-electric`.

---

## 🔌 Where to plug in real services

| Stub                                          | Replace with                                |
| --------------------------------------------- | ------------------------------------------- |
| `likeCandidate` / `superLikeCandidate` (50%/85% random match) | Server-side match resolution                |
| `app/(auth)/login.tsx` OAuth handlers         | Apple/Google/Phone (Firebase, Supabase, etc.) |
| `paywall.tsx` `setPremium(true)`              | RevenueCat / App Store / Play Billing       |
| Stock photo arrays in `edit.tsx` / `chat`     | `expo-image-picker` + signed CDN upload     |
| In-memory messages                            | Firestore / Supabase Realtime / WebSocket   |
| Mock typing indicator                         | Presence channel (e.g. Pusher, Supabase)    |
| `report()` (just blocks locally)              | Server endpoint + admin review queue        |
| `verification.tsx` mock 2.5s scan             | Liveness check (e.g. AWS Rekognition, Veriff) |

---

## 🛣 Phase 3 — Suggested next

1. **Backend** — Supabase or Firebase for users/matches/messages
2. **Real OAuth** — Apple sign-in (required by App Store), Google, Phone via Firebase
3. **Photo upload** — `expo-image-picker` + image moderation (NSFW)
4. **Push notifications** — Expo Notifications for new matches & messages
5. **Analytics** — Mixpanel/Amplitude for funnel (signup → first swipe → first match → first message → premium)
6. **Crash reporting** — Sentry
7. **App icon + splash** — design @1024 source then `expo prebuild`
8. **TestFlight + Play Internal Testing** — first beta release
