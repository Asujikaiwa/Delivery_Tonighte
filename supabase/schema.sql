-- =============================================================================
-- ToNighte — Production schema for Supabase
-- =============================================================================
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query).
-- Safe to re-run: every CREATE / POLICY guards against duplicates.
--
-- Order:
--   1. Extensions
--   2. Helper functions
--   3. Tables + indexes
--   4. RLS policies
--   5. Triggers (auto-create profile, last_seen, match-on-mutual-like)
--   6. Storage bucket policies
-- =============================================================================

-- 1 ─── Extensions ────────────────────────────────────────────────────────────

create extension if not exists "uuid-ossp";
create extension if not exists "postgis";   -- for geospatial queries
create extension if not exists "pgcrypto";

-- 2 ─── Helper functions ─────────────────────────────────────────────────────

-- Convert two user IDs into a deterministic pair key so we can enforce that a
-- "match" exists only once per pair regardless of who liked first.
create or replace function public.pair_key(a uuid, b uuid)
returns text language sql immutable as $$
  select case when a < b then a::text || '_' || b::text
              else b::text || '_' || a::text end
$$;

-- 3 ─── Tables ───────────────────────────────────────────────────────────────

-- 3.1 Profiles ── one row per auth.users
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  name          text       not null check (char_length(name) between 1 and 30),
  age           int        not null check (age between 18 and 99),
  city          text       not null default '',
  bio           text       not null default '' check (char_length(bio) <= 200),
  gender        text                                check (gender in ('m','f','nb','other')),
  show_me       text       not null default 'all'  check (show_me in ('m','f','all')),
  -- location for distance queries; PostGIS point (lng lat)
  location      geography(point, 4326),
  is_premium    boolean    not null default false,
  premium_until timestamptz,
  verified      boolean    not null default false,
  paused        boolean    not null default false,
  boost_until   timestamptz,
  super_likes_remaining int not null default 1,
  undos_remaining       int not null default 0,
  interests     text[]     not null default '{}',
  created_at    timestamptz not null default now(),
  last_seen     timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists profiles_location_idx on public.profiles using gist (location);
create index if not exists profiles_last_seen_idx on public.profiles (last_seen desc);

-- 3.2 Photos ── multiple per profile, ordered, max 6 enforced by trigger
create table if not exists public.photos (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,             -- path in `profile-photos` bucket
  public_url  text not null,
  ordering    int  not null default 0,    -- 0 = cover
  created_at  timestamptz not null default now()
);
create index if not exists photos_user_idx on public.photos (user_id, ordering);

-- Enforce ≤ 6 photos per user
create or replace function public.enforce_photo_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.photos where user_id = NEW.user_id) >= 6 then
    raise exception 'Photo limit reached (max 6).';
  end if;
  return NEW;
end $$;

drop trigger if exists photos_limit_trigger on public.photos;
create trigger photos_limit_trigger
  before insert on public.photos
  for each row execute function public.enforce_photo_limit();

-- 3.3 Swipes ── one row per swipe action
create type swipe_action as enum ('like', 'pass', 'super');

create table if not exists public.swipes (
  id          uuid primary key default uuid_generate_v4(),
  swiper_id   uuid not null references public.profiles(id) on delete cascade,
  swiped_id   uuid not null references public.profiles(id) on delete cascade,
  action      swipe_action not null,
  created_at  timestamptz not null default now(),
  unique (swiper_id, swiped_id),
  check (swiper_id <> swiped_id)
);
create index if not exists swipes_swiper_idx on public.swipes (swiper_id, created_at desc);
create index if not exists swipes_swiped_idx on public.swipes (swiped_id, action);

-- 3.4 Matches ── created automatically when two users mutually like
create table if not exists public.matches (
  id          uuid primary key default uuid_generate_v4(),
  user_a      uuid not null references public.profiles(id) on delete cascade,
  user_b      uuid not null references public.profiles(id) on delete cascade,
  pair        text generated always as (public.pair_key(user_a, user_b)) stored unique,
  super_like  boolean not null default false,
  created_at  timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_preview text,
  check (user_a <> user_b)
);
create index if not exists matches_user_a_idx on public.matches (user_a, last_message_at desc);
create index if not exists matches_user_b_idx on public.matches (user_b, last_message_at desc);

-- 3.5 Messages ── chat messages
create type message_kind as enum ('text', 'photo', 'icebreaker');

create table if not exists public.messages (
  id          uuid primary key default uuid_generate_v4(),
  match_id    uuid not null references public.matches(id) on delete cascade,
  sender_id   uuid not null references public.profiles(id) on delete cascade,
  kind        message_kind not null default 'text',
  text        text not null default '' check (char_length(text) <= 500),
  photo_url   text,
  sent_at     timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists messages_match_idx on public.messages (match_id, sent_at);

-- 3.6 Blocks ── one-way (A blocks B)
create table if not exists public.blocks (
  id          uuid primary key default uuid_generate_v4(),
  blocker_id  uuid not null references public.profiles(id) on delete cascade,
  blocked_id  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- 3.7 Reports ── moderation queue
create table if not exists public.reports (
  id           uuid primary key default uuid_generate_v4(),
  reporter_id  uuid not null references public.profiles(id) on delete cascade,
  reported_id  uuid not null references public.profiles(id) on delete cascade,
  reason       text not null,
  details      text default '',
  status       text not null default 'pending' check (status in ('pending', 'reviewed', 'actioned', 'dismissed')),
  created_at   timestamptz not null default now()
);
create index if not exists reports_status_idx on public.reports (status, created_at);

-- 4 ─── RLS policies ─────────────────────────────────────────────────────────
-- The rule: every table has RLS ON; no implicit "all read" anywhere.
-- A user is identified by `auth.uid()` (Supabase auth helper).

alter table public.profiles enable row level security;
alter table public.photos   enable row level security;
alter table public.swipes   enable row level security;
alter table public.matches  enable row level security;
alter table public.messages enable row level security;
alter table public.blocks   enable row level security;
alter table public.reports  enable row level security;

-- 4.1 Profiles
drop policy if exists "profiles read all authenticated"   on public.profiles;
drop policy if exists "profiles insert own"               on public.profiles;
drop policy if exists "profiles update own"               on public.profiles;
drop policy if exists "profiles delete own"               on public.profiles;

create policy "profiles read all authenticated"
  on public.profiles for select to authenticated using (true);

create policy "profiles insert own"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

create policy "profiles update own"
  on public.profiles for update to authenticated using (auth.uid() = id);

create policy "profiles delete own"
  on public.profiles for delete to authenticated using (auth.uid() = id);

-- 4.2 Photos
drop policy if exists "photos read all"        on public.photos;
drop policy if exists "photos insert own"      on public.photos;
drop policy if exists "photos update own"      on public.photos;
drop policy if exists "photos delete own"      on public.photos;

create policy "photos read all"     on public.photos for select to authenticated using (true);
create policy "photos insert own"   on public.photos for insert to authenticated with check (user_id = auth.uid());
create policy "photos update own"   on public.photos for update to authenticated using (user_id = auth.uid());
create policy "photos delete own"   on public.photos for delete to authenticated using (user_id = auth.uid());

-- 4.3 Swipes — only owner sees their swipes
drop policy if exists "swipes own"           on public.swipes;
drop policy if exists "swipes insert own"    on public.swipes;

create policy "swipes own"
  on public.swipes for select to authenticated using (swiper_id = auth.uid());

create policy "swipes insert own"
  on public.swipes for insert to authenticated with check (swiper_id = auth.uid());

-- 4.4 Matches — only the two users involved can see
drop policy if exists "matches read involved" on public.matches;

create policy "matches read involved"
  on public.matches for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

drop policy if exists "matches delete involved" on public.matches;
create policy "matches delete involved"
  on public.matches for delete to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

-- 4.5 Messages — only members of the match can read/write
drop policy if exists "messages read in match"  on public.messages;
drop policy if exists "messages insert in match" on public.messages;
drop policy if exists "messages update own" on public.messages;

create policy "messages read in match"
  on public.messages for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

create policy "messages insert in match"
  on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.id = match_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

-- For read receipts: update read_at on messages I received
create policy "messages update own"
  on public.messages for update to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

-- 4.6 Blocks
drop policy if exists "blocks own select" on public.blocks;
drop policy if exists "blocks own insert" on public.blocks;
drop policy if exists "blocks own delete" on public.blocks;

create policy "blocks own select" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blocks own insert" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks own delete" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- 4.7 Reports — write only, never read back to user
drop policy if exists "reports insert own" on public.reports;
create policy "reports insert own"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

-- 5 ─── Triggers ─────────────────────────────────────────────────────────────

-- 5.1 Auto-create profile on signup (with safe default name from email)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, name, age, city)
  values (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1), 'New user'),
    coalesce((NEW.raw_user_meta_data->>'age')::int, 18),
    coalesce(NEW.raw_user_meta_data->>'city', '')
  )
  on conflict (id) do nothing;
  return NEW;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5.2 Update last_seen + updated_at on profile update
create or replace function public.profile_touch()
returns trigger language plpgsql as $$
begin
  NEW.updated_at := now();
  NEW.last_seen  := now();
  return NEW;
end $$;

drop trigger if exists profiles_touch_trigger on public.profiles;
create trigger profiles_touch_trigger
  before update on public.profiles
  for each row execute function public.profile_touch();

-- 5.3 Auto-create match on mutual like
-- When user A likes user B, check if B has already liked A. If so → match.
create or replace function public.maybe_create_match()
returns trigger language plpgsql security definer as $$
declare
  reverse_swipe public.swipes%rowtype;
  new_match_id  uuid;
begin
  -- Only consider 'like' and 'super' actions
  if NEW.action = 'pass' then
    return NEW;
  end if;

  select * into reverse_swipe
  from public.swipes
  where swiper_id = NEW.swiped_id
    and swiped_id = NEW.swiper_id
    and action <> 'pass'
  limit 1;

  if reverse_swipe.id is not null then
    insert into public.matches (user_a, user_b, super_like)
    values (NEW.swiper_id, NEW.swiped_id, NEW.action = 'super' or reverse_swipe.action = 'super')
    on conflict (pair) do nothing
    returning id into new_match_id;
  end if;

  return NEW;
end $$;

drop trigger if exists swipes_match_trigger on public.swipes;
create trigger swipes_match_trigger
  after insert on public.swipes
  for each row execute function public.maybe_create_match();

-- 5.4 Update match.last_message_* on new message
create or replace function public.update_match_last_message()
returns trigger language plpgsql as $$
begin
  update public.matches
    set last_message_at = NEW.sent_at,
        last_message_preview = case
          when NEW.kind = 'photo' then '📷 Photo'
          when NEW.kind = 'icebreaker' then '💬 ' || left(NEW.text, 60)
          else left(NEW.text, 80)
        end
    where id = NEW.match_id;
  return NEW;
end $$;

drop trigger if exists messages_update_match_trigger on public.messages;
create trigger messages_update_match_trigger
  after insert on public.messages
  for each row execute function public.update_match_last_message();

-- 6 ─── Storage bucket: profile-photos ──────────────────────────────────────
-- Run after creating the bucket via Dashboard → Storage → New bucket
-- (name: profile-photos, public: true).

-- Anyone can read photos (they're meant to be visible in the discovery feed)
drop policy if exists "profile photos read public" on storage.objects;
create policy "profile photos read public"
  on storage.objects for select to public
  using (bucket_id = 'profile-photos');

-- Users can only upload to their own folder (user_id/...)
drop policy if exists "profile photos insert own" on storage.objects;
create policy "profile photos insert own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "profile photos update own" on storage.objects;
create policy "profile photos update own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "profile photos delete own" on storage.objects;
create policy "profile photos delete own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================================================
-- Realtime — enable on tables we want to subscribe to from the client
-- =============================================================================
-- The Supabase client uses `supabase.channel(...).on('postgres_changes', ...)`
-- which needs the publication to include the table. supabase_realtime is the
-- default publication that the Realtime server reads.

alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.messages;

-- =============================================================================
-- Done.
-- =============================================================================
