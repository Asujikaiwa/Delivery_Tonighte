-- ─────────────────────────────────────────────────────────────────────
-- Migration 003: Social layer + Engagement + Discovery polish
-- Run in Supabase Dashboard → SQL Editor → Run
-- ─────────────────────────────────────────────────────────────────────

-- ═════════════════════════ SET 1: Tonight social ═════════════════════

-- A. Mood — what are you looking for tonight
alter table public.profiles
  add column if not exists mood text check (mood in ('drinks','dancing','chatting','open') or mood is null),
  add column if not exists mood_until timestamptz;

-- B. Waves — quick non-commital signal at the same venue
create table if not exists public.waves (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  venue_id    uuid references public.venues(id) on delete set null,
  message     text not null default '',
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '4 hours',
  check (sender_id <> receiver_id)
);
create index if not exists waves_receiver_idx on public.waves (receiver_id, expires_at desc);
create index if not exists waves_sender_idx on public.waves (sender_id, created_at desc);
create unique index if not exists waves_dedup_idx on public.waves (sender_id, receiver_id, venue_id);

alter table public.waves enable row level security;

drop policy if exists "waves read mine" on public.waves;
create policy "waves read mine" on public.waves
  for select to authenticated
  using (receiver_id = auth.uid() or sender_id = auth.uid());

drop policy if exists "waves insert via rpc only" on public.waves;
-- (no INSERT policy = clients can't insert directly; they go through RPC)

drop policy if exists "waves update receiver" on public.waves;
create policy "waves update receiver" on public.waves
  for update to authenticated
  using (receiver_id = auth.uid());

-- C. RPC: send_wave (must be at same venue as receiver)
create or replace function public.send_wave(
  p_receiver_id uuid,
  p_message text default ''
)
returns table (id uuid, receiver_id uuid, venue_id uuid, created_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_my_venue uuid;
  v_my_until timestamptz;
  v_receiver_venue uuid;
  v_receiver_until timestamptz;
  v_wave_id uuid;
  v_created timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_receiver_id = auth.uid() then raise exception 'cannot_wave_self'; end if;

  select current_venue_id, checked_in_until
    into v_my_venue, v_my_until
    from public.profiles where id = auth.uid();

  select current_venue_id, checked_in_until
    into v_receiver_venue, v_receiver_until
    from public.profiles where id = p_receiver_id;

  if v_my_venue is null or v_my_until <= now() then
    raise exception 'you_not_at_venue';
  end if;
  if v_receiver_venue <> v_my_venue or v_receiver_until <= now() then
    raise exception 'receiver_not_at_venue';
  end if;
  if exists (select 1 from public.blocks
             where (blocker_id = p_receiver_id and blocked_id = auth.uid())
                or (blocker_id = auth.uid() and blocked_id = p_receiver_id)) then
    raise exception 'blocked';
  end if;

  insert into public.waves (sender_id, receiver_id, venue_id, message)
  values (auth.uid(), p_receiver_id, v_my_venue, coalesce(p_message, ''))
  on conflict (sender_id, receiver_id, venue_id)
    do update set created_at = excluded.created_at,
                  expires_at = excluded.expires_at,
                  read_at = null,
                  message = coalesce(excluded.message, '')
  returning waves.id, waves.created_at into v_wave_id, v_created;

  return query select v_wave_id, p_receiver_id, v_my_venue, v_created;
end $$;

-- D. RPC: get_incoming_waves
create or replace function public.get_incoming_waves()
returns table (
  id uuid, sender_id uuid, sender_name text, sender_photo text,
  venue_id uuid, venue_name text, message text,
  created_at timestamptz, read_at timestamptz
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select
    w.id, w.sender_id, p.name as sender_name,
    (select ph.public_url from public.photos ph
       where ph.user_id = p.id order by ph.ordering limit 1) as sender_photo,
    w.venue_id, v.name as venue_name,
    w.message, w.created_at, w.read_at
  from public.waves w
  join public.profiles p on p.id = w.sender_id
  left join public.venues v on v.id = w.venue_id
  where w.receiver_id = auth.uid()
    and w.expires_at > now()
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = w.sender_id)
         or (b.blocker_id = w.sender_id and b.blocked_id = auth.uid())
    )
  order by w.created_at desc
  limit 50;
$$;

-- E. RPC: mark wave read
create or replace function public.mark_waves_read()
returns void
language sql
security invoker
set search_path = public, pg_temp
as $$
  update public.waves set read_at = now()
    where receiver_id = auth.uid() and read_at is null;
$$;

-- F. RPC: set_mood
create or replace function public.set_mood(p_mood text)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_mood is not null and p_mood not in ('drinks','dancing','chatting','open') then
    raise exception 'invalid_mood';
  end if;
  update public.profiles set
    mood = p_mood,
    mood_until = case when p_mood is null then null else now() + interval '4 hours' end
  where id = auth.uid();
end $$;

-- G. Extend get_tonight_deck to include mood
drop function if exists public.get_tonight_deck(int);
create function public.get_tonight_deck(p_limit int default 30)
returns table (
  id uuid, name text, age int, bio text, gender text,
  verified boolean, interests text[], boost_until timestamptz,
  distance_km int, online boolean, photos jsonb,
  venue_id uuid, venue_name text, mood text
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with me as (
    select current_venue_id as vid, checked_in_until as until
    from public.profiles where id = auth.uid()
  )
  select
    p.id, p.name, p.age, p.bio, p.gender, p.verified, p.interests, p.boost_until,
    0 as distance_km,
    (p.last_seen > now() - interval '5 minutes') as online,
    coalesce((
      select jsonb_agg(jsonb_build_object('id', ph.id, 'public_url', ph.public_url, 'ordering', ph.ordering) order by ph.ordering)
      from public.photos ph where ph.user_id = p.id
    ), '[]'::jsonb) as photos,
    v.id as venue_id, v.name as venue_name,
    case when p.mood_until > now() then p.mood else null end as mood
  from public.profiles p
  join public.venues v on v.id = p.current_venue_id
  where p.id <> auth.uid()
    and p.current_venue_id = (select vid from me)
    and (select vid from me) is not null
    and (select until from me) > now()
    and p.checked_in_until > now()
    and p.paused = false
    and not exists (select 1 from public.swipes s where s.swiper_id = auth.uid() and s.swiped_id = p.id)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
  order by p.last_seen desc
  limit greatest(1, least(p_limit, 100));
$$;

revoke execute on function public.send_wave(uuid, text) from anon;
revoke execute on function public.get_incoming_waves() from anon;
revoke execute on function public.mark_waves_read() from anon;
revoke execute on function public.set_mood(text) from anon;
revoke execute on function public.get_tonight_deck(int) from anon;
grant execute on function public.send_wave(uuid, text) to authenticated;
grant execute on function public.get_incoming_waves() to authenticated;
grant execute on function public.mark_waves_read() to authenticated;
grant execute on function public.set_mood(text) to authenticated;
grant execute on function public.get_tonight_deck(int) to authenticated;

-- ═════════════════════ SET 2: Engagement & Notifications ════════════

-- A. expo_push_token on profile
alter table public.profiles
  add column if not exists expo_push_token text,
  add column if not exists notify_matches boolean not null default true,
  add column if not exists notify_messages boolean not null default true,
  add column if not exists notify_waves boolean not null default true;

-- B. RPC: register push token
create or replace function public.register_push_token(p_token text)
returns void
language sql
security invoker
set search_path = public, pg_temp
as $$
  update public.profiles set expo_push_token = nullif(p_token, '')
  where id = auth.uid();
$$;

-- C. RPC: admirers (people who liked me but I haven't swiped on)
create or replace function public.get_admirers()
returns table (
  id uuid, name text, age int, photo text, liked_at timestamptz, super_like boolean
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select
    p.id, p.name, p.age,
    (select ph.public_url from public.photos ph
       where ph.user_id = p.id order by ph.ordering limit 1) as photo,
    s.created_at as liked_at,
    (s.action = 'super') as super_like
  from public.swipes s
  join public.profiles p on p.id = s.swiper_id
  where s.swiped_id = auth.uid()
    and s.action in ('like','super')
    and not exists (
      select 1 from public.swipes mine
      where mine.swiper_id = auth.uid() and mine.swiped_id = s.swiper_id
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = s.swiper_id)
         or (b.blocker_id = s.swiper_id and b.blocked_id = auth.uid())
    )
  order by s.created_at desc
  limit 100;
$$;

-- D. RPC: count admirers (non-premium can see the count but not the faces)
create or replace function public.count_admirers()
returns int
language sql stable security invoker
set search_path = public, pg_temp
as $$
  select count(*)::int
  from public.swipes s
  where s.swiped_id = auth.uid()
    and s.action in ('like','super')
    and not exists (
      select 1 from public.swipes mine
      where mine.swiper_id = auth.uid() and mine.swiped_id = s.swiper_id);
$$;

revoke execute on function public.register_push_token(text) from anon;
revoke execute on function public.get_admirers() from anon;
revoke execute on function public.count_admirers() from anon;
grant execute on function public.register_push_token(text) to authenticated;
grant execute on function public.get_admirers() to authenticated;
grant execute on function public.count_admirers() to authenticated;

-- ═════════════════════ SET 3: Discovery polish ═════════════════════════

-- A. Profile prompts (fill-in-the-blank)
alter table public.profiles
  add column if not exists prompts jsonb not null default '[]'::jsonb;
-- prompts shape: [{ "question": "My ideal Friday night is...", "answer": "..." }]

-- B. Stories — 24hr ephemeral photo/video status
create table if not exists public.stories (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  public_url   text not null,
  caption      text not null default '',
  venue_id     uuid references public.venues(id) on delete set null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '24 hours'
);
create index if not exists stories_user_idx on public.stories (user_id, expires_at desc);
create index if not exists stories_expires_idx on public.stories (expires_at);

alter table public.stories enable row level security;

drop policy if exists "stories read all authenticated" on public.stories;
create policy "stories read all authenticated" on public.stories
  for select to authenticated using (expires_at > now());

drop policy if exists "stories insert own" on public.stories;
create policy "stories insert own" on public.stories
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "stories delete own" on public.stories;
create policy "stories delete own" on public.stories
  for delete to authenticated using (user_id = auth.uid());

-- C. RPC: get_stories_from_matches — show stories from people I matched with
create or replace function public.get_stories_from_matches()
returns table (
  user_id uuid, name text, photo text,
  stories jsonb
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with my_matches as (
    select case when user_a = auth.uid() then user_b else user_a end as other_id
    from public.matches
    where user_a = auth.uid() or user_b = auth.uid()
  )
  select
    p.id as user_id, p.name,
    (select ph.public_url from public.photos ph
       where ph.user_id = p.id order by ph.ordering limit 1) as photo,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'public_url', s.public_url,
        'caption', s.caption,
        'created_at', s.created_at,
        'expires_at', s.expires_at
      ) order by s.created_at desc)
      from public.stories s
      where s.user_id = p.id and s.expires_at > now()
    ), '[]'::jsonb) as stories
  from my_matches m
  join public.profiles p on p.id = m.other_id
  where exists (select 1 from public.stories s
                where s.user_id = p.id and s.expires_at > now());
$$;

revoke execute on function public.get_stories_from_matches() from anon;
grant execute on function public.get_stories_from_matches() to authenticated;

-- D. Stories storage bucket
insert into storage.buckets (id, name, public)
  values ('stories', 'stories', true)
  on conflict (id) do nothing;

drop policy if exists "stories upload own folder" on storage.objects;
create policy "stories upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'stories' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "stories read all" on storage.objects;
create policy "stories read all" on storage.objects
  for select to authenticated using (bucket_id = 'stories');

drop policy if exists "stories delete own folder" on storage.objects;
create policy "stories delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'stories' and (storage.foldername(name))[1] = auth.uid()::text);
