-- ─────────────────────────────────────────────────────────────────────
-- Migration 006: Extra revenue surfaces
--   • Power Hour — 1-hour mega boost (3× the visibility of a regular boost)
--   • Recover Unmatched — bring back an unmatched conversation (a la carte)
--   • Travel Mode — pretend to be in a different city (Spotlight tier perk + a la carte day pass)
--   • Incognito Mode — browse without appearing in others' decks (Spotlight perk + a la carte day pass)
--   • Profile Tip — send a small one-off cash gift to a match (creator economy)
-- Run in Supabase Dashboard → SQL Editor → Run.
-- ─────────────────────────────────────────────────────────────────────

alter table public.profiles
  add column if not exists power_hour_until  timestamptz,
  add column if not exists travel_mode_until timestamptz,
  add column if not exists travel_lat        double precision,
  add column if not exists travel_lng        double precision,
  add column if not exists incognito_until   timestamptz,
  add column if not exists power_hours_remaining int not null default 0 check (power_hours_remaining >= 0),
  add column if not exists recovers_remaining    int not null default 0 check (recovers_remaining >= 0);

-- ═══════════════════════ Tips ════════════════════════════════════════
create table if not exists public.tips (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references auth.users(id) on delete cascade,
  receiver_id  uuid not null references auth.users(id) on delete cascade,
  match_id     uuid references public.matches(id) on delete set null,
  amount_cents int not null check (amount_cents between 100 and 50000),
  currency     text not null default 'USD',
  message      text not null default '' check (char_length(message) <= 280),
  created_at   timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists tips_receiver_idx on public.tips (receiver_id, created_at desc);
create index if not exists tips_sender_idx on public.tips (sender_id, created_at desc);

alter table public.tips enable row level security;
drop policy if exists "tips read mine" on public.tips;
create policy "tips read mine" on public.tips for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- ═══════════════════════ RPCs ════════════════════════════════════════

-- spend_power_hour — burn 1 power hour token → 1-hour mega boost
create or replace function public.spend_power_hour()
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_remaining int;
  v_until timestamptz;
begin
  select power_hours_remaining into v_remaining from public.profiles where id = auth.uid();
  if coalesce(v_remaining,0) <= 0 then raise exception 'no_power_hours_left'; end if;
  update public.profiles
    set power_hours_remaining = power_hours_remaining - 1,
        power_hour_until = greatest(coalesce(power_hour_until, now()), now()) + interval '1 hour',
        boost_until = greatest(coalesce(boost_until, now()), now()) + interval '1 hour'
    where id = auth.uid()
    returning power_hour_until into v_until;
  return v_until;
end $$;

-- recover_unmatched — given a deleted match, set up a fresh pending swipe
-- to surface that person again (with their consent on their next swipe).
-- For simplicity we re-insert into matches if they haven't blocked us.
create or replace function public.recover_match(p_other_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_remaining int;
  v_match_id uuid;
  v_pair text;
begin
  if p_other_id = auth.uid() then raise exception 'cannot_recover_self'; end if;
  select recovers_remaining into v_remaining from public.profiles where id = auth.uid();
  if coalesce(v_remaining,0) <= 0 then raise exception 'no_recovers_left'; end if;

  if exists (select 1 from public.blocks
             where (blocker_id = p_other_id and blocked_id = auth.uid())
                or (blocker_id = auth.uid() and blocked_id = p_other_id)) then
    raise exception 'blocked';
  end if;

  update public.profiles set recovers_remaining = recovers_remaining - 1 where id = auth.uid();
  -- Insert a fresh match. The trigger that maintains `pair` will handle dedup.
  v_pair := least(auth.uid()::text, p_other_id::text) || '_' || greatest(auth.uid()::text, p_other_id::text);
  insert into public.matches (user_a, user_b, pair, super_like)
  values (auth.uid(), p_other_id, v_pair, false)
  on conflict (pair) do nothing
  returning id into v_match_id;
  if v_match_id is null then
    select id into v_match_id from public.matches where pair = v_pair;
  end if;
  return v_match_id;
end $$;

-- start_travel_mode — set your virtual lat/lng for N days.
create or replace function public.start_travel_mode(
  p_lat double precision,
  p_lng double precision,
  p_days int default 1
)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_until timestamptz;
begin
  if p_days <= 0 or p_days > 30 then raise exception 'invalid_days'; end if;
  update public.profiles
    set travel_lat = p_lat, travel_lng = p_lng,
        travel_mode_until = greatest(coalesce(travel_mode_until, now()), now()) + (p_days || ' days')::interval
    where id = auth.uid()
    returning travel_mode_until into v_until;
  return v_until;
end $$;

create or replace function public.stop_travel_mode()
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  update public.profiles set travel_lat = null, travel_lng = null, travel_mode_until = null
    where id = auth.uid();
$$;

-- start_incognito — hide from others' decks for N days.
create or replace function public.start_incognito(p_days int default 1)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_until timestamptz;
begin
  if p_days <= 0 or p_days > 30 then raise exception 'invalid_days'; end if;
  update public.profiles
    set incognito_until = greatest(coalesce(incognito_until, now()), now()) + (p_days || ' days')::interval
    where id = auth.uid()
    returning incognito_until into v_until;
  return v_until;
end $$;

create or replace function public.stop_incognito()
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  update public.profiles set incognito_until = null where id = auth.uid();
$$;

-- send_tip — send a small cash gift to a match (mock-charged via record_purchase).
create or replace function public.send_tip(
  p_receiver_id uuid,
  p_amount_cents int,
  p_match_id uuid default null,
  p_message text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if p_receiver_id = auth.uid() then raise exception 'cannot_tip_self'; end if;
  if p_amount_cents < 100 or p_amount_cents > 50000 then raise exception 'invalid_amount'; end if;
  insert into public.tips (sender_id, receiver_id, match_id, amount_cents, message)
  values (auth.uid(), p_receiver_id, p_match_id, p_amount_cents, coalesce(p_message,''))
  returning id into v_id;
  return v_id;
end $$;

-- ═══════════════════════ Honor incognito in deck ═════════════════════
drop function if exists public.get_deck(int, int, int, boolean, int);
create function public.get_deck(
  p_age_min int default 18,
  p_age_max int default 99,
  p_max_distance_km int default null,
  p_online_only boolean default false,
  p_limit int default 30
)
returns table (
  id uuid, name text, age int, bio text, gender text,
  verified boolean, interests text[], boost_until timestamptz,
  distance_km int, online boolean, photos jsonb
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with me as (
    select
      coalesce(
        case when travel_mode_until > now()
          then st_setsrid(st_makepoint(travel_lng, travel_lat),4326)::geography
          else null
        end,
        location
      ) as loc
    from public.profiles where id = auth.uid()
  )
  select
    p.id, p.name, p.age, p.bio, p.gender, p.verified, p.interests, p.boost_until,
    case
      when p.location is not null and (select loc from me) is not null
        then round(st_distance((select loc from me), p.location) / 1000.0)::int
      else null
    end as distance_km,
    (p.last_seen > now() - interval '5 minutes') as online,
    coalesce((
      select jsonb_agg(jsonb_build_object('id', ph.id, 'public_url', ph.public_url, 'ordering', ph.ordering) order by ph.ordering)
      from public.photos ph where ph.user_id = p.id
    ), '[]'::jsonb) as photos
  from public.profiles p
  where p.id <> auth.uid()
    and p.paused = false
    and (p.incognito_until is null or p.incognito_until <= now())  -- honor incognito
    and p.age between p_age_min and p_age_max
    and (not p_online_only or p.last_seen > now() - interval '5 minutes')
    and not exists (
      select 1 from public.swipes s
      where s.swiper_id = auth.uid() and s.swiped_id = p.id
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
    and (
      p_max_distance_km is null
      or (select loc from me) is null
      or p.location is null
      or st_distance((select loc from me), p.location) <= p_max_distance_km * 1000.0
    )
  order by
    (p.boost_until is not null and p.boost_until > now()) desc,
    (p.power_hour_until is not null and p.power_hour_until > now()) desc,
    distance_km asc nulls last,
    p.last_seen desc
  limit greatest(1, least(p_limit, 100));
$$;

-- Extend record_purchase to handle the new SKUs.
create or replace function public.record_purchase(
  p_sku text,
  p_amount_cents int,
  p_currency text default 'USD',
  p_provider text default 'mock',
  p_provider_ref text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_purchase_id uuid;
  v_expires timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  v_expires := case
    when p_sku in ('glow.plus.monthly','glow.spotlight.monthly') then now() + interval '1 month'
    when p_sku in ('glow.plus.yearly','glow.spotlight.yearly')   then now() + interval '1 year'
    when p_sku = 'travel.1day'    then now() + interval '1 day'
    when p_sku = 'incognito.1day' then now() + interval '1 day'
    else null
  end;

  insert into public.purchases (user_id, sku, amount_cents, currency, provider, provider_ref, expires_at)
  values (auth.uid(), p_sku, p_amount_cents, p_currency, p_provider, p_provider_ref, v_expires)
  returning id into v_purchase_id;

  if p_sku in ('glow.plus.monthly','glow.plus.yearly') then
    update public.profiles set
      is_premium = true, glow_tier = 'plus', glow_until = v_expires,
      premium_until = v_expires,
      super_likes_remaining = greatest(super_likes_remaining, 5),
      undos_remaining = greatest(undos_remaining, 3),
      boosts_remaining = greatest(boosts_remaining, 1)
    where id = auth.uid();
  elsif p_sku in ('glow.spotlight.monthly','glow.spotlight.yearly') then
    update public.profiles set
      is_premium = true, glow_tier = 'spotlight', glow_until = v_expires,
      premium_until = v_expires,
      super_likes_remaining = greatest(super_likes_remaining, 10),
      undos_remaining = greatest(undos_remaining, 10),
      boosts_remaining = boosts_remaining + 5,
      roses_remaining = roses_remaining + 3,
      peeks_remaining = peeks_remaining + 5,
      power_hours_remaining = power_hours_remaining + 1
    where id = auth.uid();
  elsif p_sku = 'pack.roses.1'   then update public.profiles set roses_remaining = roses_remaining + 1   where id = auth.uid();
  elsif p_sku = 'pack.roses.5'   then update public.profiles set roses_remaining = roses_remaining + 5   where id = auth.uid();
  elsif p_sku = 'pack.roses.12'  then update public.profiles set roses_remaining = roses_remaining + 12  where id = auth.uid();
  elsif p_sku = 'pack.boost.1'   then update public.profiles set boosts_remaining = boosts_remaining + 1 where id = auth.uid();
  elsif p_sku = 'pack.boost.5'   then update public.profiles set boosts_remaining = boosts_remaining + 5 where id = auth.uid();
  elsif p_sku = 'pack.superlikes.5'  then update public.profiles set super_likes_remaining = super_likes_remaining + 5  where id = auth.uid();
  elsif p_sku = 'pack.superlikes.25' then update public.profiles set super_likes_remaining = super_likes_remaining + 25 where id = auth.uid();
  elsif p_sku = 'pack.peeks.3'   then update public.profiles set peeks_remaining = peeks_remaining + 3   where id = auth.uid();
  elsif p_sku = 'pack.peeks.10'  then update public.profiles set peeks_remaining = peeks_remaining + 10  where id = auth.uid();
  elsif p_sku = 'spotlight.30m'  then update public.profiles set spotlight_until = greatest(coalesce(spotlight_until, now()), now()) + interval '30 minutes' where id = auth.uid();
  elsif p_sku = 'spotlight.2h'   then update public.profiles set spotlight_until = greatest(coalesce(spotlight_until, now()), now()) + interval '2 hours' where id = auth.uid();
  -- NEW
  elsif p_sku = 'pack.powerhour.1' then update public.profiles set power_hours_remaining = power_hours_remaining + 1 where id = auth.uid();
  elsif p_sku = 'pack.powerhour.3' then update public.profiles set power_hours_remaining = power_hours_remaining + 3 where id = auth.uid();
  elsif p_sku = 'pack.recover.1'   then update public.profiles set recovers_remaining = recovers_remaining + 1 where id = auth.uid();
  elsif p_sku = 'pack.recover.5'   then update public.profiles set recovers_remaining = recovers_remaining + 5 where id = auth.uid();
  elsif p_sku = 'travel.1day'      then update public.profiles set travel_mode_until = greatest(coalesce(travel_mode_until, now()), now()) + interval '1 day' where id = auth.uid();
  elsif p_sku = 'incognito.1day'   then update public.profiles set incognito_until = greatest(coalesce(incognito_until, now()), now()) + interval '1 day' where id = auth.uid();
  end if;

  return v_purchase_id;
end $$;

revoke execute on function public.spend_power_hour() from anon;
revoke execute on function public.recover_match(uuid) from anon;
revoke execute on function public.start_travel_mode(double precision, double precision, int) from anon;
revoke execute on function public.stop_travel_mode() from anon;
revoke execute on function public.start_incognito(int) from anon;
revoke execute on function public.stop_incognito() from anon;
revoke execute on function public.send_tip(uuid, int, uuid, text) from anon;
revoke execute on function public.get_deck(int,int,int,boolean,int) from anon;

grant execute on function public.spend_power_hour() to authenticated;
grant execute on function public.recover_match(uuid) to authenticated;
grant execute on function public.start_travel_mode(double precision, double precision, int) to authenticated;
grant execute on function public.stop_travel_mode() to authenticated;
grant execute on function public.start_incognito(int) to authenticated;
grant execute on function public.stop_incognito() to authenticated;
grant execute on function public.send_tip(uuid, int, uuid, text) to authenticated;
grant execute on function public.get_deck(int,int,int,boolean,int) to authenticated;
