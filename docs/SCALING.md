# ToNighte — Scaling Plan

แผนรองรับการเติบโต ตั้งแต่ MVP จนถึงระดับ "คนใช้เยอะมาก". เน้น **โตทีละขั้น เปลี่ยนแค่ส่วนที่จำเป็น** ไม่ over-engineer ตั้งแต่ต้น.

## สรุประดับการเติบโต

| ระดับ | DAU | MAU โดยประมาณ | Stack สำคัญ | ค่าใช้จ่าย/เดือน |
|------|------|---------------|-------------|------------------------|
| MVP | < 200 | < 1k | Supabase Free | **$0** |
| Early | 1k–5k | 10k–50k | Supabase Free → Pro | **$0–$25** |
| Growth | 10k–50k | 100k–500k | Supabase Pro + Edge Functions + CDN | **$50–$300** |
| Scale | 100k+ | 1M+ | Supabase Team/Enterprise หรือย้าย DB เอง, Redis, push fanout | **$500–$3,000+** |

> เลขนี้เป็นกรอบความคิด ไม่ใช่ตัวเลขที่บังคับ — ให้ดูตัวชี้วัด (DB CPU, latency p95, error rate) ก่อนตัดสินใจเปลี่ยน.

---

## 1. Database (Postgres + RLS)

**สิ่งที่ทำไว้แล้ว**

- RLS เปิดทุกตารางหลัก
- Index ครอบคลุม hot path: `swipes(swiper_id)`, `swipes(swiped_id, action)`, `matches(user_a)`, `matches(user_b)`, `messages(match_id, sent_at)`, `photos(user_id, ordering)`, `profiles.location` (GIST), `profiles.last_seen`
- Discovery deck ย้ายเป็น **RPC ฝั่ง server** (`get_deck`) ใช้ `NOT EXISTS` → scale ได้กับ swipes หลักล้านแถว
- Matches list ย้ายเป็น RPC (`get_my_matches`) ที่คำนวณ `unread`, `online`, join other profile ในรอบเดียว
- SECURITY DEFINER trigger functions ล็อก search_path แล้ว, revoke EXECUTE จาก anon

**เมื่อเริ่มร้อน (DB CPU > 60% ช่วงพีค)**

1. อัพ **Supabase Pro** ($25/mo) — มี PgBouncer + 2-core compute + PITR backups
2. เพิ่ม partial index ที่ deck ใช้บ่อย: `create index profiles_active_idx on profiles (age, last_seen desc) where paused = false;`
3. ย้ายข้อความเก่า (> 6 เดือน) ไป archive table

**เมื่อหนักจริง (M+ DAU)**

1. **Partition `messages` ตาม `sent_at` รายเดือน** — query chat ปกติแตะแค่ partition ล่าสุด
2. **Read replicas** สำหรับ deck/profile read
3. ถ้าจะย้ายออก: Aurora / Neon / Crunchy Bridge + PgBouncer + PostgREST

## 2. Realtime (matches / messages)

ตอนนี้ใช้ Supabase Realtime broadcast บน `matches` และ `messages`.

**ข้อจำกัด**: Free = 2 concurrent connections; Pro = 200; Team = 500+.

- เมื่อมีคน online > 200 → อัพ Pro
- เมื่อ > 10k concurrent → ใช้ Realtime แค่ matches list, chat ใช้ **Pusher/Ably/Stream Chat** แยก (ลด load บน DB)
- รูปแบบที่ดี: subscribe เฉพาะ "ห้องที่กำลังเปิดอยู่" ไม่ subscribe ทุก match (chat screen ทำตรงนี้แล้ว)

## 3. Storage (รูปโปรไฟล์)

ตอนนี้ใช้ Supabase Storage public bucket `profile-photos`.

- **MVP**: ฟรี 1GB ~ 5,000 รูป
- **Pro**: 100GB + bandwidth $0.09/GB egress
- **Growth**:
  - เปิด **Supabase Image Transformation** (Pro+) → เสิร์ฟรูปขนาดที่จอต้องการ ลด egress 60–80%
  - ใส่ **Cloudflare R2** เป็น CDN (R2 ไม่มี egress fee)
- **Scale**: S3 + CloudFront หรือ R2 + Workers + signed URL + lifecycle policy

**Photo moderation** — ก่อนเปิดให้คนข้างนอกเห็นรูป:

- Phase 1: Sightengine ($29/mo) หรือ AWS Rekognition (~$0.001/รูป)
- Phase 2: Edge Function ดักตอน upload → moderate ก่อนเปิด `public_url`

## 4. Auth

ปัจจุบัน: Apple + Google (Supabase-managed OAuth).

- **MVP–Early**: Free Supabase auth รองรับ 50k MAU
- **Growth**: เพิ่ม **Phone OTP**
  - Twilio: ~$0.0075/SMS (TH ~$0.05) — งบ ~$50–200/mo
  - หรือ Firebase Phone Auth ฟรี 10k/เดือน
- **Anti-abuse**:
  - เปิด rate limiting ใน Supabase Auth settings
  - ใส่ Cloudflare Turnstile (ฟรี) กัน bot

## 5. Push Notifications

**Phase 1**: ใช้ **Expo Notifications** + Supabase Edge Function

```
on INSERT into messages
  → trigger calls edge function `notify_message`
  → ดึง expo_push_token ของอีกฝ่ายจาก profiles
  → POST https://exp.host/--/api/v2/push/send
```

- Edge Function ฟรีถึง 500k invocations/เดือนใน Free tier
- ต้องเก็บ `expo_push_token` ใน profiles + ขออนุญาตตอน app เปิด

**Phase 2 (1M+ DAU)**: ย้ายไป **OneSignal** หรือ **AWS SNS** + worker fanout (Redis queue)

## 6. Search & Discovery

ตอนนี้ deck ใช้ Postgres + PostGIS — เพียงพอจนถึงแสน rows.

**เมื่อโต**:

- **Recommender แบบเรียนรู้**: ตาราง `swipe_features` (vector ของ interests, age bucket, prefs) + pgvector → cosine similarity
- **Geospatial**: PostGIS GIST (มีแล้ว) เร็วพอจนถึง ~1M users. เกินนั้น → S2/H3 cell indexing
- **Filter เพิ่ม**: height, education, looking for, smoking/drinking — แค่เพิ่ม column + parameter ใน `get_deck`

## 7. Anti-abuse, Safety & Moderation

- **Block/Report**: มีแล้ว + report จะ block อัตโนมัติ
- **Rate limit swipes**: เพิ่ม trigger บน `swipes` — user ตัวเดียว > 100 swipes/นาที → reject
- **Moderation queue**: ใช้ตาราง `reports` + Supabase Studio view ให้ทีม moderator
- **AI photo moderation**: ดูข้อ 3
- **Verification (selfie)**: ตอนนี้ mock 2.5s → production ใช้ Microblink / Veriff / FaceTec (~$0.10/check)

## 8. Monetization (Premium)

UI พร้อมแล้ว (paywall, super likes, undo, boost). ต้องต่อ:

- **iOS**: `react-native-iap` → App Store Connect IAP → Edge Function verify receipt → `is_premium=true`
- **Android**: `react-native-iap` → Google Play Billing → validate ผ่าน Google Play API
- **Server-side validation**: Edge Function ทุกครั้ง app เช็ค (กัน jailbreak)
- **Stripe** ถ้าเปิด web ภายหลัง

## 9. Observability

- **MVP**: Supabase Dashboard, Expo Crash + Sentry (ฟรี 5k events/mo)
- **Growth**:
  - **Sentry Performance** สำหรับ slow query + error grouping
  - **Posthog** (self-host ได้) สำหรับ funnel + retention analytics
  - **Grafana + Prometheus** สำหรับ infra (ถ้าออกจาก Supabase)

ตัวชี้วัดที่ต้องตาม:
- Deck p95 latency (เป้า < 300ms)
- Match → first message conversion rate
- Day 1/7/30 retention
- Crash-free sessions %

## 10. Cost projection (rough)

```
500 DAU    | Supabase Free + Sentry Free                                | $0
5k DAU     | Pro $25 + Sentry $26 + Sightengine $29                     | ~$80
50k DAU    | Pro + 2 add-ons + image CDN + Twilio                       | ~$300
500k DAU   | Team $599 + read replica + Sightengine pro + IAP fees      | ~$1.5k
1M+ DAU    | Enterprise / self-hosted Postgres + Redis + push fanout    | $5k+
```

---

## Migration checklist

### ก่อนเปิดให้คนใช้จริง (Day 0)

- [ ] `.env` ใช้ publishable key เท่านั้นในแอป — service-role ห้ามขึ้น client
- [ ] เปิด **Supabase Auth → Rate Limits** (default พอ)
- [ ] เปิด CAPTCHA (Cloudflare Turnstile) หน้าสมัคร
- [ ] **Database → Backups** = Pro tier เมื่อมี user จริง (Free ไม่มี PITR)
- [ ] photo moderation pipeline พร้อม (Sightengine + Edge Function)
- [ ] App Store + Play IAP setup + server-side receipt validation
- [ ] `expo_push_token` เก็บใน profiles + push edge function พร้อม

### เมื่อแตะ 1k DAU

- [ ] อัพ **Supabase Pro** ($25/mo)
- [ ] เปิด **PgBouncer (Supavisor)** ใน Project settings
- [ ] เพิ่ม Sentry + Posthog
- [ ] Index audit: รัน `pg_stat_statements` หา slow queries

### เมื่อแตะ 10k DAU

- [ ] เปิด image transform + CDN
- [ ] Partition `messages` ตามเดือน
- [ ] เพิ่ม read replica สำหรับ deck queries
- [ ] Edge Function แทน DB trigger สำหรับงานหนัก (push, ML)

### เมื่อแตะ 100k DAU

- [ ] ย้าย chat realtime ออกจาก Postgres → Pusher/Ably หรือ self-host Phoenix
- [ ] ทบทวนสถาปัตยกรรม: ยังอยู่บน Supabase หรือย้ายไป Postgres ที่ดูแลเอง
- [ ] Recommender ML pipeline (pgvector หรือ external)

---

## งานที่ยังต้องทำต่อ (เรียงตาม priority)

1. **Push notifications** — ส่งเมื่อมี match/ข้อความใหม่ (สำคัญที่สุดต่อ retention)
2. **Photo moderation** — ก่อนเปิดให้คนข้างนอก
3. **IAP wiring** — เปิด revenue
4. **Phone OTP** — ลด barrier สมัคร (คนไม่มี Apple/Google ID)
5. **Capture user location** — `expo-location` → ตั้ง `profiles.location` (deck รองรับแล้ว แค่ยังไม่มีคนเก็บ)
6. **Recommender** — เริ่มจาก collaborative filtering ง่ายๆ บน likes
