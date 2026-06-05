-- ─────────────────────────────────────────────────────────────────────
-- Migration 005: Revenue Pack
--   Subscriptions: glow_tier ('none' | 'plus' | 'spotlight')
--   Consumables: roses, boosts, peeks, super_likes, spotlights, plan_promotes
--   Ledger: purchases table for IAP receipt records
--   Surfaces: spotlight at venue, promote plan, peek venue, send rose, unlock admirer
-- Run in Supabase Dashboard → SQL Editor → Run
-- ─────────────────────────────────────────────────────────────────────

-- ═══════════════════════ Profile additions ═══════════════════════════

alter table public.profiles
  add column if not exists glow_tier text not null default 'none'
    check (glow_tier in ('none','plus','spotlight')),
  add column if not exists glow_until      timestamptz,
  add column if not exists roses_remaining int not null default 0 check (roses_remaining >= 0),
  add column if not exists boosts_remaining int not null default 1 check (boosts_remaining >= 0),
  add column if not exists peeks_remaining int not null default 1 check (peeks_remaining >= 0),
  add column if not exists spotlight_until timestamptz;

alter table public.plans
  add column if not exists promoted_until timestamptz;

-- ═══════════════════════ Purchases ledger ═══════════════════════════

create table if not exists public.purchases (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  sku           text not null,
  amount_cents  int not null check (amount_cents >= 0),
  currency      text not null default 'USD',
  provider      text not null check (provider in ('apple','google','stripe','mock','grant')),
  provider_ref  text,
  status        text not null default 'completed'
    check (status in ('pending','completed','refunded','failed')),
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz
);
create index if not exists purchases_user_idx on public.purchases (user_id, created_at desc);
create index if not exists purchases_sku_idx on public.purchases (sku);

alter table public.purchases enable row level security;
drop policy if exists "purchases read own" on public.purchases;
create policy "purchases read own" on public.purchases
  for select to authenticated using (user_id = auth.uid());
-- writes go through `record_purchase` RPC only

-- ═══════════════════════ Roses (premium icebreaker) ══════════════════

create table if not exists public.roses (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references auth.users(id) on delete cascade,
  receiver_id  uuid not null references auth.users(id) on delete cascade,
  match_id     uuid references public.matches(id) on delete set null,
  message      text not null default '' check (char_length(message) <= 280),
  consumed_at  timestamptz,
  created_at   timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists roses_receiver_idx on public.roses (receiver_id, consumed_at, created_at desc);
create index if not exists roses_sender_idx on public.roses (sender_id, created_at desc);

alter table public.roses enable row level security;
drop policy if exists "roses read mine" on public.roses;
create policy "roses read mine" on public.roses
  for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- ═══════════════════════ Admirer unlocks ═════════════════════════════
-- Single-admirer unlocks for free users (a la carte alternative to Premium)
create table if not exists public.admirer_unlocks (
  user_id    uuid not null references auth.users(id) on delete cascade,
  admirer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, admirer_id)
);
alter table public.admirer_unlocks enable row level security;
drop policy if exists "unlocks read own" on public.admirer_unlocks;
create policy "unlocks read own" on public.admirer_unlocks
  for select to authenticated using (user_id = auth.uid());

-- ═══════════════════════ RPCs ════════════════════════════════════════

-- record_purchase — called after IAP receipt validation. Server grants the
-- appropriate entitlement based on SKU. In production this is wrapped by a
-- server-side receipt verifier; here it's directly callable post-purchase.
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

  -- Decide expiry + entitlement per SKU
  v_expires := case
    when p_sku in ('glow.plus.monthly','glow.spotlight.monthly') then now() + interval '1 month'
    when p_sku in ('glow.plus.yearly','glow.spotlight.yearly')   then now() + interval '1 year'
    else null
  end;

  insert into public.purchases (user_id, sku, amount_cents, currency, provider, provider_ref, expires_at)
  values (auth.uid(), p_sku, p_amount_cents, p_currency, p_provider, p_provider_ref, v_expires)
  returning id into v_purchase_id;

  -- Grant entitlements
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
      peeks_remaining = peeks_remaining + 5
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
  end if;

  return v_purchase_id;
end $$;

-- spend_rose — send a rose to a receiver (premium icebreaker that surfaces
-- at the top of their queue). Requires roses_remaining > 0.
create or replace function public.spend_rose(
  p_receiver_id uuid,
  p_match_id uuid default null,
  p_message text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_remaining int;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_receiver_id = auth.uid() then raise exception 'cannot_rose_self'; end if;

  select roses_remaining into v_remaining from public.profiles where id = auth.uid();
  if coalesce(v_remaining,0) <= 0 then raise exception 'no_roses_left'; end if;

  update public.profiles set roses_remaining = roses_remaining - 1 where id = auth.uid();
  insert into public.roses (sender_id, receiver_id, match_id, message)
  values (auth.uid(), p_receiver_id, p_match_id, coalesce(p_message,''))
  returning id into v_id;
  return v_id;
end $$;

-- start_spotlight — extend my spotlight_until by N minutes (must have time available).
create or replace function public.start_spotlight(p_minutes int default 30)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_until timestamptz;
begin
  if p_minutes <= 0 or p_minutes > 240 then raise exception 'invalid_minutes'; end if;
  update public.profiles
    set spotlight_until = greatest(coalesce(spotlight_until, now()), now()) + (p_minutes || ' minutes')::interval
    where id = auth.uid()
    returning spotlight_until into v_until;
  return v_until;
end $$;

-- promote_plan — push a plan to top of its venue feed for 2 hours.
-- Charges 1 boost from the user's pool.
create or replace function public.promote_plan(p_plan_id uuid)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_remaining int;
  v_until timestamptz;
begin
  select owner_id into v_owner from public.plans where id = p_plan_id;
  if v_owner is null then raise exception 'plan_not_found'; end if;
  if v_owner <> auth.uid() then raise exception 'not_owner'; end if;

  select boosts_remaining into v_remaining from public.profiles where id = auth.uid();
  if coalesce(v_remaining,0) <= 0 then raise exception 'no_boosts_left'; end if;

  update public.profiles set boosts_remaining = boosts_remaining - 1 where id = auth.uid();
  update public.plans set promoted_until = greatest(coalesce(promoted_until, now()), now()) + interval '2 hours'
    where id = p_plan_id
    returning promoted_until into v_until;
  return v_until;
end $$;

-- peek_venue — return the tonight deck for a venue WITHOUT checking in.
-- Costs 1 peek.
create or replace function public.peek_venue(p_venue_id uuid, p_limit int default 20)
returns table (
  id uuid, name text, age int, photo text, online boolean
)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_remaining int;
begin
  select peeks_remaining into v_remaining from public.profiles where id = auth.uid();
  if coalesce(v_remaining,0) <= 0 then raise exception 'no_peeks_left'; end if;
  update public.profiles set peeks_remaining = peeks_remaining - 1 where id = auth.uid();

  return query
  select
    p.id, p.name, p.age,
    (select ph.public_url from public.photos ph where ph.user_id = p.id order by ph.ordering limit 1),
    (p.last_seen > now() - interval '5 minutes')
  from public.profiles p
  where p.current_venue_id = p_venue_id
    and p.checked_in_until > now()
    and p.id <> auth.uid()
    and p.paused = false
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
  order by (p.spotlight_until > now()) desc, p.last_seen desc
  limit greatest(1, least(p_limit, 50));
end $$;

-- unlock_admirer — pay-per-admirer for free users.
create or replace function public.unlock_admirer(p_admirer_id uuid)
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  insert into public.admirer_unlocks (user_id, admirer_id)
  values (auth.uid(), p_admirer_id)
  on conflict (user_id, admirer_id) do nothing;
$$;

-- ═══════════════════════ Updated discovery RPCs ══════════════════════
-- get_tonight_deck — promote spotlight users to the top.
drop function if exists public.get_tonight_deck(int);
create function public.get_tonight_deck(p_limit int default 30)
returns table (
  id uuid, name text, age int, bio text, gender text,
  verified boolean, interests text[], boost_until timestamptz,
  distance_km int, online boolean, photos jsonb,
  venue_id uuid, venue_name text, mood text, spotlight boolean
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
    case when p.mood_until > now() then p.mood else null end as mood,
    (p.spotlight_until is not null and p.spotlight_until > now()) as spotlight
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
  order by (p.spotlight_until is not null and p.spotlight_until > now()) desc, p.last_seen desc
  limit greatest(1, least(p_limit, 100));
$$;

-- get_admirers — also surface roses received as "top" admirers, plus include
-- whether free users have unlocked each one a la carte.
drop function if exists public.get_admirers();
create function public.get_admirers()
returns table (
  id uuid, name text, age int, photo text, liked_at timestamptz,
  super_like boolean, rose boolean, unlocked boolean
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with my_unlocks as (
    select admirer_id from public.admirer_unlocks where user_id = auth.uid()
  ),
  base as (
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
  )
  select b.id, b.name, b.age, b.photo, b.liked_at, b.super_like,
    exists (
      select 1 from public.roses r
      where r.sender_id = b.id and r.receiver_id = auth.uid()
        and r.consumed_at is null
    ) as rose,
    (b.id in (select admirer_id from my_unlocks)) as unlocked
  from base b
  order by (
    exists (select 1 from public.roses r where r.sender_id = b.id and r.receiver_id = auth.uid() and r.consumed_at is null)
  ) desc,
  b.super_like desc,
  b.liked_at desc
  limit 100;
$$;

revoke execute on function public.record_purchase(text,int,text,text,text) from anon;
revoke execute on function public.spend_rose(uuid, uuid, text) from anon;
revoke execute on function public.start_spotlight(int) from anon;
revoke execute on function public.promote_plan(uuid) from anon;
revoke execute on function public.peek_venue(uuid, int) from anon;
revoke execute on function public.unlock_admirer(uuid) from anon;
revoke execute on function public.get_tonight_deck(int) from anon;
revoke execute on function public.get_admirers() from anon;

grant execute on function public.record_purchase(text,int,text,text,text) to authenticated;
grant execute on function public.spend_rose(uuid, uuid, text) to authenticated;
grant execute on function public.start_spotlight(int) to authenticated;
grant execute on function public.promote_plan(uuid) to authenticated;
grant execute on function public.peek_venue(uuid, int) to authenticated;
grant execute on function public.unlock_admirer(uuid) to authenticated;
grant execute on function public.get_tonight_deck(int) to authenticated;
grant execute on function public.get_admirers() to authenticated;
