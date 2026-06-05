-- ─────────────────────────────────────────────────────────────────────
-- Migration 007: Revenue Expansion
--   • Stickers — in-chat sticker packs ($1.99–$4.99)
--   • Chat Themes — animated chat backdrops ($2.99 each)
--   • Profile Themes — animated profile borders ($2.99 each)
--   • Gift Subscriptions — buy Glow/Spotlight for a match
--   • Read Receipts — pay to see when match read your message
--   • Looking For — promoted intent tag at top of profile
-- Run in Supabase Dashboard → SQL Editor → Run.
-- ─────────────────────────────────────────────────────────────────────

-- ═══════════════════════ Profile additions ═══════════════════════════
alter table public.profiles
  add column if not exists owned_sticker_packs   text[] not null default '{}',
  add column if not exists owned_chat_themes     text[] not null default '{}',
  add column if not exists owned_profile_themes  text[] not null default '{}',
  add column if not exists active_chat_theme     text,
  add column if not exists active_profile_theme  text,
  add column if not exists read_receipts_until   timestamptz,
  add column if not exists looking_for           text check (looking_for is null or char_length(looking_for) <= 40),
  add column if not exists looking_for_promoted_until timestamptz;

-- ═══════════════════════ Gifts (gift subscription) ═══════════════════
create table if not exists public.gifts (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null references auth.users(id) on delete cascade,
  receiver_id   uuid not null references auth.users(id) on delete cascade,
  sku           text not null,
  amount_cents  int not null,
  currency      text not null default 'USD',
  message       text not null default '' check (char_length(message) <= 280),
  redeemed_at   timestamptz,
  created_at    timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists gifts_receiver_idx on public.gifts (receiver_id, redeemed_at, created_at desc);
create index if not exists gifts_sender_idx on public.gifts (sender_id, created_at desc);

alter table public.gifts enable row level security;
drop policy if exists "gifts read mine" on public.gifts;
create policy "gifts read mine" on public.gifts for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- ═══════════════════════ Sticker sends (audit) ═══════════════════════
-- Stickers are sent as messages where kind = 'sticker' (added below).
-- The catalog of available stickers lives client-side in lib/catalog.ts.

-- Extend message kinds to include sticker
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'messages_kind_check' and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages drop constraint messages_kind_check;
  end if;
end $$;
alter table public.messages
  add constraint messages_kind_check check (kind in ('text','photo','icebreaker','voice','sticker'));
alter table public.messages
  add column if not exists sticker_id text;

-- ═══════════════════════ RPCs ════════════════════════════════════════

-- gift_subscription — buy Glow+ / Spotlight as a gift for another user.
create or replace function public.gift_subscription(
  p_receiver_id uuid,
  p_sku text,
  p_amount_cents int,
  p_message text default ''
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_until timestamptz;
begin
  if p_receiver_id = auth.uid() then raise exception 'cannot_gift_self'; end if;
  if p_sku not in ('glow.plus.monthly','glow.plus.yearly','glow.spotlight.monthly','glow.spotlight.yearly') then
    raise exception 'invalid_gift_sku';
  end if;

  insert into public.gifts (sender_id, receiver_id, sku, amount_cents, message)
  values (auth.uid(), p_receiver_id, p_sku, p_amount_cents, coalesce(p_message,''))
  returning id into v_id;

  -- Auto-redeem on the receiver — IRL the receiver gets a notification to accept.
  v_until := case
    when p_sku like '%.yearly' then now() + interval '1 year'
    else now() + interval '1 month'
  end;
  if p_sku like 'glow.plus.%' then
    update public.profiles set
      is_premium = true, glow_tier = 'plus', glow_until = v_until, premium_until = v_until
    where id = p_receiver_id and (glow_until is null or glow_until < v_until);
  else
    update public.profiles set
      is_premium = true, glow_tier = 'spotlight', glow_until = v_until, premium_until = v_until,
      roses_remaining = roses_remaining + 3
    where id = p_receiver_id and (glow_until is null or glow_until < v_until);
  end if;

  update public.gifts set redeemed_at = now() where id = v_id;
  return v_id;
end $$;

-- buy_sticker_pack / chat_theme / profile_theme — add to owned arrays.
create or replace function public.buy_sticker_pack(p_pack_id text)
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  update public.profiles set
    owned_sticker_packs = (
      select array_agg(distinct x) from unnest(owned_sticker_packs || array[p_pack_id]) as x
    )
  where id = auth.uid();
$$;

create or replace function public.buy_chat_theme(p_theme_id text)
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  update public.profiles set
    owned_chat_themes = (
      select array_agg(distinct x) from unnest(owned_chat_themes || array[p_theme_id]) as x
    ),
    active_chat_theme = coalesce(active_chat_theme, p_theme_id)
  where id = auth.uid();
$$;

create or replace function public.buy_profile_theme(p_theme_id text)
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  update public.profiles set
    owned_profile_themes = (
      select array_agg(distinct x) from unnest(owned_profile_themes || array[p_theme_id]) as x
    ),
    active_profile_theme = coalesce(active_profile_theme, p_theme_id)
  where id = auth.uid();
$$;

-- enable_read_receipts — paid feature, 1 month at a time.
create or replace function public.enable_read_receipts(p_months int default 1)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_until timestamptz;
begin
  if p_months <= 0 or p_months > 12 then raise exception 'invalid_months'; end if;
  update public.profiles
    set read_receipts_until = greatest(coalesce(read_receipts_until, now()), now()) + (p_months || ' months')::interval
    where id = auth.uid()
    returning read_receipts_until into v_until;
  return v_until;
end $$;

-- promote_looking_for — show your "Looking for..." tag at the top of profile for 24h.
create or replace function public.promote_looking_for(p_text text)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_until timestamptz;
begin
  if p_text is null or char_length(trim(p_text)) = 0 or char_length(p_text) > 40 then
    raise exception 'invalid_text';
  end if;
  update public.profiles
    set looking_for = p_text,
        looking_for_promoted_until = greatest(coalesce(looking_for_promoted_until, now()), now()) + interval '24 hours'
    where id = auth.uid()
    returning looking_for_promoted_until into v_until;
  return v_until;
end $$;

-- Extend record_purchase to handle new SKUs.
create or replace function public.record_purchase(
  p_sku text, p_amount_cents int, p_currency text default 'USD',
  p_provider text default 'mock', p_provider_ref text default null
)
returns uuid
language plpgsql security invoker set search_path = public, pg_temp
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
    when p_sku = 'readreceipts.1m' then now() + interval '1 month'
    when p_sku = 'readreceipts.1y' then now() + interval '1 year'
    else null
  end;

  insert into public.purchases (user_id, sku, amount_cents, currency, provider, provider_ref, expires_at)
  values (auth.uid(), p_sku, p_amount_cents, p_currency, p_provider, p_provider_ref, v_expires)
  returning id into v_purchase_id;

  if p_sku in ('glow.plus.monthly','glow.plus.yearly') then
    update public.profiles set
      is_premium = true, glow_tier = 'plus', glow_until = v_expires, premium_until = v_expires,
      super_likes_remaining = greatest(super_likes_remaining, 5),
      undos_remaining = greatest(undos_remaining, 3),
      boosts_remaining = greatest(boosts_remaining, 1)
    where id = auth.uid();
  elsif p_sku in ('glow.spotlight.monthly','glow.spotlight.yearly') then
    update public.profiles set
      is_premium = true, glow_tier = 'spotlight', glow_until = v_expires, premium_until = v_expires,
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
  elsif p_sku = 'pack.powerhour.1' then update public.profiles set power_hours_remaining = power_hours_remaining + 1 where id = auth.uid();
  elsif p_sku = 'pack.powerhour.3' then update public.profiles set power_hours_remaining = power_hours_remaining + 3 where id = auth.uid();
  elsif p_sku = 'pack.recover.1'   then update public.profiles set recovers_remaining = recovers_remaining + 1 where id = auth.uid();
  elsif p_sku = 'pack.recover.5'   then update public.profiles set recovers_remaining = recovers_remaining + 5 where id = auth.uid();
  elsif p_sku = 'travel.1day'      then update public.profiles set travel_mode_until = greatest(coalesce(travel_mode_until, now()), now()) + interval '1 day' where id = auth.uid();
  elsif p_sku = 'incognito.1day'   then update public.profiles set incognito_until = greatest(coalesce(incognito_until, now()), now()) + interval '1 day' where id = auth.uid();
  elsif p_sku = 'readreceipts.1m'  then update public.profiles set read_receipts_until = greatest(coalesce(read_receipts_until, now()), now()) + interval '1 month'   where id = auth.uid();
  elsif p_sku = 'readreceipts.1y'  then update public.profiles set read_receipts_until = greatest(coalesce(read_receipts_until, now()), now()) + interval '12 months' where id = auth.uid();
  elsif p_sku like 'sticker.%'     then perform public.buy_sticker_pack(replace(p_sku, 'sticker.', ''));
  elsif p_sku like 'theme.chat.%'  then perform public.buy_chat_theme(replace(p_sku, 'theme.chat.', ''));
  elsif p_sku like 'theme.profile.%' then perform public.buy_profile_theme(replace(p_sku, 'theme.profile.', ''));
  end if;

  return v_purchase_id;
end $$;

revoke execute on function public.gift_subscription(uuid, text, int, text) from anon;
revoke execute on function public.buy_sticker_pack(text) from anon;
revoke execute on function public.buy_chat_theme(text) from anon;
revoke execute on function public.buy_profile_theme(text) from anon;
revoke execute on function public.enable_read_receipts(int) from anon;
revoke execute on function public.promote_looking_for(text) from anon;
grant execute on function public.gift_subscription(uuid, text, int, text) to authenticated;
grant execute on function public.buy_sticker_pack(text) to authenticated;
grant execute on function public.buy_chat_theme(text) to authenticated;
grant execute on function public.buy_profile_theme(text) to authenticated;
grant execute on function public.enable_read_receipts(int) to authenticated;
grant execute on function public.promote_looking_for(text) to authenticated;
