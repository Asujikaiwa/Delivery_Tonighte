-- ─────────────────────────────────────────────────────────────────────
-- Migration 002: "Tonight at a venue" — match people at the same bar/club.
-- A: GPS check-in (verify user within 150 m of venue)
-- C: QR check-in (scan QR at venue → deep link → token check)
-- Run this once in Supabase Dashboard → SQL Editor → Run.
-- ─────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

create table if not exists public.venues (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  slug            text not null unique,
  type            text not null check (type in ('bar','club','rooftop','lounge','speakeasy')),
  address         text not null default '',
  location        geography(Point, 4326) not null,
  cover_photo_url text,
  qr_token        text not null unique,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists venues_location_idx on public.venues using gist (location);
create index if not exists venues_qr_token_idx on public.venues (qr_token);

alter table public.venues enable row level security;

drop policy if exists "venues read all" on public.venues;
create policy "venues read all" on public.venues
  for select to authenticated using (active = true);

alter table public.profiles
  add column if not exists current_venue_id uuid references public.venues(id) on delete set null,
  add column if not exists checked_in_until timestamptz;

create index if not exists profiles_current_venue_idx
  on public.profiles (current_venue_id, checked_in_until)
  where current_venue_id is not null;

-- ─── Seed venues ─────────────────────────────────────────────────────
insert into public.venues (slug, name, type, address, location, cover_photo_url, qr_token) values
  ('sing-sing-theater', $$Sing Sing Theater$$, 'club', $$Sukhumvit 45, Bangkok$$, st_setsrid(st_makepoint(100.5697, 13.7372),4326)::geography, 'https://images.unsplash.com/photo-1572116469696-31de0f17cc34?w=800&q=80', '185369feddc66cdd869c1267'),
  ('beam', $$BEAM$$, 'club', $$72 Soi Sukhumvit 26$$, st_setsrid(st_makepoint(100.5749, 13.7339),4326)::geography, 'https://images.unsplash.com/photo-1571266028243-d220c6a89f4f?w=800&q=80', '007846e18a97310a063a5719'),
  ('iron-fairies', $$The Iron Fairies$$, 'speakeasy', $$Thonglor Soi 5$$, st_setsrid(st_makepoint(100.579, 13.7376),4326)::geography, 'https://images.unsplash.com/photo-1543007630-9710e4a00a20?w=800&q=80', '468066125be3a9469e06e94b'),
  ('tep-bar', $$Tep Bar$$, 'bar', $$69-71 Soi Nana, Chinatown$$, st_setsrid(st_makepoint(100.5174, 13.7407),4326)::geography, 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=800&q=80', 'c7bb63ecd7f284133c0f9f23'),
  ('octave-rooftop', $$Octave Rooftop Lounge$$, 'rooftop', $$Marriott Sukhumvit 57$$, st_setsrid(st_makepoint(100.5826, 13.7242),4326)::geography, 'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=800&q=80', 'b93f4749c72be4a19fdd9369'),
  ('vesper', $$Vesper$$, 'bar', $$10/15 Convent Road$$, st_setsrid(st_makepoint(100.5364, 13.7259),4326)::geography, 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=800&q=80', '58be859eb7de0a65b23344fe'),
  ('backstage-cocktail-bar', $$Backstage Cocktail Bar$$, 'speakeasy', $$Thonglor Soi 8$$, st_setsrid(st_makepoint(100.5773, 13.733),4326)::geography, 'https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=800&q=80', '397db771e2f2e19263fc0715'),
  ('ce-la-vi', $$CÉ LA VI Bangkok$$, 'rooftop', $$King Power Mahanakhon$$, st_setsrid(st_makepoint(100.5283, 13.7237),4326)::geography, 'https://images.unsplash.com/photo-1517732306149-e8f829eb588a?w=800&q=80', '51cada2103ecb0afbdd9ea4a'),
  ('q-and-a', $$Q&A Bar$$, 'speakeasy', $$Sukhumvit Soi 21$$, st_setsrid(st_makepoint(100.5613, 13.7437),4326)::geography, 'https://images.unsplash.com/photo-1574096079513-d8259312b785?w=800&q=80', '023caa83f9e88cc520bf34c1'),
  ('rabbit-hole', $$Rabbit Hole$$, 'speakeasy', $$Thonglor Soi 4$$, st_setsrid(st_makepoint(100.5806, 13.7331),4326)::geography, 'https://images.unsplash.com/photo-1561575808-d6d6a3a4d97a?w=800&q=80', 'e5bdc9b5025ad9a2bb624591'),
  ('sky-bar-lebua', $$Sky Bar at Lebua$$, 'rooftop', $$State Tower, Silom$$, st_setsrid(st_makepoint(100.5169, 13.7224),4326)::geography, 'https://images.unsplash.com/photo-1572116469696-31de0f17cc34?w=800&q=80', '24a111d52473364626068f1f'),
  ('above-eleven', $$Above Eleven$$, 'rooftop', $$Fraser Suites Sukhumvit 11$$, st_setsrid(st_makepoint(100.5586, 13.7438),4326)::geography, 'https://images.unsplash.com/photo-1573676473877-f8d4f9f9b9c4?w=800&q=80', '01f489ff29230467ed12fe27'),
  ('tropic-city', $$Tropic City$$, 'bar', $$Charoen Krung 28$$, st_setsrid(st_makepoint(100.5135, 13.729),4326)::geography, 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&q=80', '125c3f1287931fdc1cb2173c'),
  ('the-bamboo-bar', $$The Bamboo Bar$$, 'lounge', $$Mandarin Oriental$$, st_setsrid(st_makepoint(100.5141, 13.7233),4326)::geography, 'https://images.unsplash.com/photo-1525268323446-0505b6fe7778?w=800&q=80', 'e520fca69a87c73948a5efdc'),
  ('mahaniyom', $$Mahaniyom Cocktail Bar$$, 'speakeasy', $$Phra Khanong$$, st_setsrid(st_makepoint(100.598, 13.7062),4326)::geography, 'https://images.unsplash.com/photo-1485872299712-c47d6403ec55?w=800&q=80', '061786e1df69bd41fff670cb'),
  ('tichuca', $$Tichuca Rooftop Bar$$, 'rooftop', $$T-One Building, Sukhumvit 40$$, st_setsrid(st_makepoint(100.5806, 13.7283),4326)::geography, 'https://images.unsplash.com/photo-1574093822720-8c9e8e7d80c1?w=800&q=80', 'dbbb86d1c43f56407f4cfd36'),
  ('penicillin', $$Penicillin$$, 'speakeasy', $$71/3 Sukhumvit Soi 24$$, st_setsrid(st_makepoint(100.5805, 13.7325),4326)::geography, 'https://images.unsplash.com/photo-1568644396922-5c3bfae12521?w=800&q=80', '569e1d885b3c9b03e78ef0f8'),
  ('equilibrium', $$Equilibrium$$, 'speakeasy', $$Charoen Krung$$, st_setsrid(st_makepoint(100.5142, 13.727),4326)::geography, 'https://images.unsplash.com/photo-1518407374950-3c34db8a8067?w=800&q=80', '6a7f9e6dd4c12c791b8f9f9c')
on conflict (slug) do nothing;

-- ─── RPCs ────────────────────────────────────────────────────────────

-- A) Check in by GPS: server verifies the device is within 150 m of the venue.
create or replace function public.check_in_venue(
  p_venue_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_hours int default 4
)
returns table (venue_id uuid, name text, checked_in_until timestamptz)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_loc geography;
  v_dist double precision;
  v_name text;
  v_until timestamptz;
begin
  select location, name into v_loc, v_name from public.venues
  where id = p_venue_id and active = true;
  if v_loc is null then raise exception 'venue_not_found'; end if;

  v_dist := st_distance(v_loc, st_setsrid(st_makepoint(p_lng, p_lat),4326)::geography);
  if v_dist > 150 then
    raise exception 'too_far_from_venue: %m away', round(v_dist)::int;
  end if;

  v_until := now() + make_interval(hours => greatest(1, least(p_hours, 8)));

  update public.profiles
    set current_venue_id = p_venue_id,
        checked_in_until = v_until,
        location = st_setsrid(st_makepoint(p_lng, p_lat),4326)::geography,
        last_seen = now()
    where id = auth.uid();

  return query select p_venue_id, v_name, v_until;
end $$;

-- C) Check in by QR token: the QR being scanned is proof of presence at venue.
create or replace function public.check_in_by_qr(
  p_qr_token text,
  p_hours int default 4
)
returns table (venue_id uuid, name text, checked_in_until timestamptz)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_name text;
  v_until timestamptz;
begin
  select id, name into v_id, v_name from public.venues
  where qr_token = p_qr_token and active = true;
  if v_id is null then raise exception 'invalid_qr_token'; end if;

  v_until := now() + make_interval(hours => greatest(1, least(p_hours, 8)));

  update public.profiles
    set current_venue_id = v_id,
        checked_in_until = v_until,
        last_seen = now()
    where id = auth.uid();

  return query select v_id, v_name, v_until;
end $$;

-- Check out — clears state immediately.
create or replace function public.check_out_venue()
returns void
language sql
security invoker
set search_path = public, pg_temp
as $$
  update public.profiles
    set current_venue_id = null, checked_in_until = null
    where id = auth.uid();
$$;

-- Tonight deck: people checked in to the same venue as me, still within
-- their window, minus self/blocked/swiped. Returns same shape as get_deck
-- so the existing SwipeCard component renders without changes.
create or replace function public.get_tonight_deck(p_limit int default 30)
returns table (
  id uuid, name text, age int, bio text, gender text,
  verified boolean, interests text[], boost_until timestamptz,
  distance_km int, online boolean, photos jsonb,
  venue_id uuid, venue_name text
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
    0 as distance_km,                          -- same venue, distance is "right here"
    (p.last_seen > now() - interval '5 minutes') as online,
    coalesce((
      select jsonb_agg(jsonb_build_object('id', ph.id, 'public_url', ph.public_url, 'ordering', ph.ordering) order by ph.ordering)
      from public.photos ph where ph.user_id = p.id
    ), '[]'::jsonb) as photos,
    v.id as venue_id, v.name as venue_name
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

-- Nearby venues with live active-user count.
create or replace function public.get_nearby_venues(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision default 10,
  p_limit int default 25
)
returns table (
  id uuid, name text, slug text, type text, address text,
  cover_photo_url text, distance_m int, active_count int
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with origin as (select st_setsrid(st_makepoint(p_lng, p_lat),4326)::geography as g)
  select
    v.id, v.name, v.slug, v.type, v.address, v.cover_photo_url,
    round(st_distance((select g from origin), v.location))::int as distance_m,
    (select count(*) from public.profiles p
       where p.current_venue_id = v.id
         and p.checked_in_until > now()
         and p.paused = false)::int as active_count
  from public.venues v
  where v.active = true
    and st_distance((select g from origin), v.location) <= p_radius_km * 1000
  order by st_distance((select g from origin), v.location) asc
  limit greatest(1, least(p_limit, 100));
$$;

-- Lookup a venue by QR token (for the confirmation screen before check-in).
create or replace function public.get_venue_by_qr(p_qr_token text)
returns table (id uuid, name text, slug text, type text, address text, cover_photo_url text)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select id, name, slug, type, address, cover_photo_url
  from public.venues where qr_token = p_qr_token and active = true;
$$;

-- Grants
revoke execute on function public.check_in_venue(uuid, double precision, double precision, int) from anon;
revoke execute on function public.check_in_by_qr(text, int) from anon;
revoke execute on function public.check_out_venue() from anon;
revoke execute on function public.get_tonight_deck(int) from anon;
revoke execute on function public.get_nearby_venues(double precision, double precision, double precision, int) from anon;
revoke execute on function public.get_venue_by_qr(text) from anon;

grant execute on function public.check_in_venue(uuid, double precision, double precision, int) to authenticated;
grant execute on function public.check_in_by_qr(text, int) to authenticated;
grant execute on function public.check_out_venue() to authenticated;
grant execute on function public.get_tonight_deck(int) to authenticated;
grant execute on function public.get_nearby_venues(double precision, double precision, double precision, int) to authenticated;
grant execute on function public.get_venue_by_qr(text) to authenticated;
