# Supabase setup — ToNighte (Phase 3a)

Step-by-step guide to wire ToNighte to a Supabase backend. ~30 minutes.

---

## 0. Prerequisites

- Supabase account (free — no credit card needed). Sign up: https://supabase.com/dashboard
- Node 18+ and the project running locally already (`npm install` done)

---

## 1. Create a Supabase project

1. Open https://supabase.com/dashboard → **New project**
2. Name: `tonighte`, password: (save it!), **region: Singapore** (lowest latency to Thailand)
3. Wait ~2 min for provisioning

---

## 2. Run the schema

1. In the project, open **SQL Editor → New query**
2. Open `supabase/schema.sql` from this repo, copy ALL of it
3. Paste into the SQL Editor → **Run** (▶ button or `Ctrl+Enter`)
4. You should see "Success. No rows returned."

This creates:
- 7 tables (profiles, photos, swipes, matches, messages, blocks, reports)
- RLS policies on all of them
- Triggers (auto-create profile on signup, auto-match on mutual like, etc.)
- Storage policies for the `profile-photos` bucket
- Realtime publication on `matches` and `messages`

---

## 3. Create the storage bucket

1. **Storage → New bucket**
2. Name: `profile-photos`
3. ✅ Public bucket — check this on
4. Click **Save**

The RLS policies from schema.sql are already in place — uploads are restricted
to `<userId>/...` paths.

---

## 4. Enable Apple sign-in

1. **Authentication → Providers → Apple**
2. Toggle **Enable Apple provider** on
3. You'll need:
   - **Services ID** (from Apple Developer)
   - **Team ID** (from Apple Developer membership)
   - **Key ID + private key**

> If you don't have an Apple Developer account yet ($99/yr), skip this for
> now and test with Google only.

Full guide: https://supabase.com/docs/guides/auth/social-login/auth-apple

---

## 5. Enable Google sign-in

1. **Authentication → Providers → Google**
2. Create OAuth credentials at https://console.cloud.google.com/apis/credentials
   - Application type: **Web application**
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
3. Copy the **Client ID** and **Client Secret** into the Supabase provider screen
4. ✅ Enable Google provider → **Save**

---

## 6. Wire env vars in the app

1. Get your project keys: **Settings → API** in Supabase Dashboard
   - **Project URL** (e.g. `https://abcdefghij.supabase.co`)
   - **anon public key** (long JWT starting with `eyJ...`)

2. In the ToNighte repo root, copy the example env file:
   ```bash
   cp .env.example .env
   ```

3. Open `.env` and fill in both values:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://abcdefghij.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
   ```

---

## 7. Install the new dependencies

```bash
npm install @supabase/supabase-js @react-native-async-storage/async-storage \
  react-native-url-polyfill expo-apple-authentication expo-auth-session \
  expo-web-browser expo-linking expo-crypto expo-image-picker expo-file-system \
  base64-arraybuffer dotenv --legacy-peer-deps
```

> `--legacy-peer-deps` because we already had to bypass peer dep checks for
> Reanimated / worklets earlier in the project.

---

## 8. Delete the static `app.json` (replaced by `app.config.ts`)

Expo prioritizes `app.config.ts` over `app.json` but having both is confusing.
Delete `app.json` from the project root.

---

## 9. Run

```bash
npx expo start --lan --clear
```

Press `a` (Android) or `i` (iOS). Try:
- Sign in with Google (or Apple on a real iPhone — Apple sign-in doesn't work
  in the simulator without setup)
- Edit your profile — type a bio, save → reload the app → bio persists ✅
- Upload a photo — pick from your library, see it appear in the gallery
- On a second device with a second account: like each other → match appears
  in real time on both screens 🎉

---

## Troubleshooting

**"Missing SUPABASE_URL"** in console
→ `.env` not loaded. Restart Metro with `npx expo start --clear`.

**Apple sign-in fails on simulator**
→ Use a real iPhone. Simulators don't fully support Apple Sign-In.

**"new row violates row-level security policy"**
→ Your user wasn't logged in when the request fired. Check the auth state in
the React DevTools / make sure `useAuthSession()` is mounted.

**Realtime not firing**
→ Check **Database → Replication** in Supabase Dashboard. `matches` and
`messages` must appear under `supabase_realtime` publication. The schema.sql
already adds them but if you ran it before creating the tables, re-run the
last `alter publication` lines.

**Photo upload returns 403**
→ The bucket isn't public, OR the file path doesn't start with `<userId>/`.
The helper in `lib/storage.ts` enforces this — make sure you call it via the
store, not directly.

---

## Inspecting data

In Supabase Dashboard:
- **Table editor** — browse rows, edit, delete
- **SQL Editor** — run ad-hoc queries (e.g. `select * from matches order by created_at desc limit 10`)
- **Auth → Users** — see signed-up users, manually create test ones
- **Storage → profile-photos** — browse uploaded photos

---

## What's NOT included (yet — Phase 3b+)

- ❌ Phone OTP (requires Twilio — adds SMS costs)
- ❌ Distance computation via PostGIS (`location` column is created but
  unused — the deck shows distance: 0). To enable: capture user location
  with `expo-location`, then write a Postgres function returning
  `ST_Distance(...)::int`.
- ❌ Online presence (uses a fixed `false` — wire `supabase.channel().track()`)
- ❌ Push notifications — use Expo Notifications + a tiny Supabase Edge Function
  to fan out on `messages` INSERT
- ❌ Photo moderation — recommend Sightengine / AWS Rekognition before showing
  user-uploaded photos publicly

Each of these is a small follow-up PR.
