-- ─────────────────────────────────────────────────────────────────────
-- Migration 009: Referrals + Spotify link
--   • Referral codes — every user gets a code; new signups using a code
--     earn the referrer 1 month Glow+ free (capped at 3/month).
--   • Spotify linking — premium feature, users link their Spotify and
--     show a "currently jamming" status on their profile.
-- Run in Supabase Dashboard → SQL Editor → Run.
-- ─────────────────────────────────────────────────────────────────────

alter table public.profiles
  add column if not exists referral_code text unique,
  add column if not exists referred_by_code text,
  add column if not exists spotify_url text check (spotify_url is null or char_length(spotify_url) <= 200);

-- Backfill referral codes for existing users.
update public.profiles
  set referral_code = upper(substring(encode(gen_random_bytes(4),'hex'), 1, 6))
  where referral_code is null;

-- Auto-set referral_code on insert.
create or replace function public.set_referral_code()
returns trigger
language plpgsql security invoker set search_path = public, pg_temp
as $$
begin
  if NEW.referral_code is null then
    NEW.referral_code := upper(substring(encode(gen_random_bytes(4),'hex'), 1, 6));
  end if;
  return NEW;
end $$;

drop trigger if exists profiles_set_referral_code on public.profiles;
create trigger profiles_set_referral_code
  before insert on public.profiles
  for each row execute function public.set_referral_code();

-- ═══════════════════════ Rewards ledger ══════════════════════════════
create table if not exists public.referral_rewards (
  id           uuid primary key default gen_random_uuid(),
  referrer_id  uuid not null references auth.users(id) on delete cascade,
  referred_id  uuid not null references auth.users(id) on delete cascade,
  reward_sku   text not null,
  granted_at   timestamptz not null default now(),
  unique (referrer_id, referred_id)
);
create index if not exists referral_rewards_referrer_idx on public.referral_rewards (referrer_id, granted_at desc);

alter table public.referral_rewards enable row level security;
drop policy if exists "referrals read mine" on public.referral_rewards;
create policy "referrals read mine" on public.referral_rewards
  for select to authenticated using (referrer_id = auth.uid() or referred_id = auth.uid());

-- ═══════════════════════ RPCs ════════════════════════════════════════

-- redeem_referral_code — called once during onboarding to attribute the user
-- to a referrer and grant the referrer a 1-month Glow+ (max 3 per month).
create or replace function public.redeem_referral_code(p_code text)
returns void
language plpgsql security invoker set search_path = public, pg_temp
as $$
declare
  v_referrer uuid;
  v_recent int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_code is null or char_length(trim(p_code)) = 0 then raise exception 'invalid_code'; end if;

  -- Has the user already redeemed?
  if exists (select 1 from public.profiles where id = auth.uid() and referred_by_code is not null) then
    raise exception 'already_redeemed';
  end if;

  -- Look up the referrer
  select id into v_referrer from public.profiles where upper(referral_code) = upper(p_code);
  if v_referrer is null then raise exception 'code_not_found'; end if;
  if v_referrer = auth.uid() then raise exception 'cannot_refer_self'; end if;

  -- Cap rewards at 3 per calendar month per referrer
  select count(*) into v_recent from public.referral_rewards
    where referrer_id = v_referrer and granted_at > now() - interval '30 days';
  if v_recent >= 3 then
    -- Still attribute the redemption but no reward granted.
    update public.profiles set referred_by_code = p_code where id = auth.uid();
    return;
  end if;

  -- Attribute + reward
  update public.profiles set referred_by_code = p_code where id = auth.uid();
  insert into public.referral_rewards (referrer_id, referred_id, reward_sku)
    values (v_referrer, auth.uid(), 'glow.plus.monthly')
    on conflict (referrer_id, referred_id) do nothing;

  -- Grant the referrer 1 month of Glow+
  update public.profiles set
    is_premium = true, glow_tier = 'plus',
    glow_until = greatest(coalesce(glow_until, now()), now()) + interval '1 month',
    premium_until = greatest(coalesce(premium_until, now()), now()) + interval '1 month'
  where id = v_referrer;
end $$;

create or replace function public.get_my_referrals()
returns table (
  referrer_id uuid, referred_id uuid, referred_name text, granted_at timestamptz, reward_sku text
)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select r.referrer_id, r.referred_id, p.name, r.granted_at, r.reward_sku
  from public.referral_rewards r
  join public.profiles p on p.id = r.referred_id
  where r.referrer_id = auth.uid()
  order by r.granted_at desc;
$$;

revoke execute on function public.redeem_referral_code(text) from anon;
revoke execute on function public.get_my_referrals() from anon;
grant execute on function public.redeem_referral_code(text) to authenticated;
grant execute on function public.get_my_referrals() to authenticated;
