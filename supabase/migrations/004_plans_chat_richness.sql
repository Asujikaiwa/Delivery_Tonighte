-- ─────────────────────────────────────────────────────────────────────
-- Migration 004: Plans tonight + Chat++ + Profile richness
-- Run in Supabase Dashboard → SQL Editor → Run
-- ─────────────────────────────────────────────────────────────────────

-- ═════════════════════════ SET 4: Plans tonight ══════════════════════

create table if not exists public.plans (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users(id) on delete cascade,
  venue_id        uuid references public.venues(id) on delete set null,
  title           text not null check (char_length(title) between 1 and 80),
  description     text not null default '' check (char_length(description) <= 280),
  when_at         timestamptz not null,
  max_attendees   int not null default 6 check (max_attendees between 2 and 50),
  visibility      text not null default 'matches' check (visibility in ('matches','venue','public')),
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null
);
create index if not exists plans_venue_idx on public.plans (venue_id, expires_at desc);
create index if not exists plans_owner_idx on public.plans (owner_id, when_at desc);
create index if not exists plans_when_idx on public.plans (when_at);

alter table public.plans enable row level security;

drop policy if exists "plans read" on public.plans;
create policy "plans read" on public.plans
  for select to authenticated
  using (
    expires_at > now() and (
      owner_id = auth.uid()
      or visibility = 'public'
      or (
        visibility = 'matches'
        and exists (
          select 1 from public.matches m
          where (m.user_a = auth.uid() and m.user_b = owner_id)
             or (m.user_b = auth.uid() and m.user_a = owner_id)
        )
      )
      or (
        visibility = 'venue'
        and exists (
          select 1 from public.profiles p
          where p.id = auth.uid()
            and p.current_venue_id = plans.venue_id
            and p.checked_in_until > now()
        )
      )
    )
  );

drop policy if exists "plans insert own" on public.plans;
create policy "plans insert own" on public.plans
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "plans update own" on public.plans;
create policy "plans update own" on public.plans
  for update to authenticated using (owner_id = auth.uid());

drop policy if exists "plans delete own" on public.plans;
create policy "plans delete own" on public.plans
  for delete to authenticated using (owner_id = auth.uid());

create table if not exists public.plan_rsvps (
  plan_id     uuid not null references public.plans(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  status      text not null check (status in ('going','maybe','declined')),
  created_at  timestamptz not null default now(),
  primary key (plan_id, user_id)
);
create index if not exists plan_rsvps_user_idx on public.plan_rsvps (user_id, created_at desc);

alter table public.plan_rsvps enable row level security;

drop policy if exists "rsvps read" on public.plan_rsvps;
create policy "rsvps read" on public.plan_rsvps
  for select to authenticated using (true);

drop policy if exists "rsvps upsert own" on public.plan_rsvps;
create policy "rsvps upsert own" on public.plan_rsvps
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "rsvps update own" on public.plan_rsvps;
create policy "rsvps update own" on public.plan_rsvps
  for update to authenticated using (user_id = auth.uid());
drop policy if exists "rsvps delete own" on public.plan_rsvps;
create policy "rsvps delete own" on public.plan_rsvps
  for delete to authenticated using (user_id = auth.uid());

-- RPCs
create or replace function public.create_plan(
  p_venue_id uuid,
  p_title text,
  p_when timestamptz,
  p_description text default '',
  p_max_attendees int default 6,
  p_visibility text default 'matches'
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_when < now() then raise exception 'when_in_past'; end if;

  insert into public.plans (owner_id, venue_id, title, when_at, description, max_attendees, visibility, expires_at)
  values (auth.uid(), p_venue_id, p_title, p_when, coalesce(p_description,''), p_max_attendees, p_visibility, p_when + interval '6 hours')
  returning id into v_id;

  -- creator is auto-RSVP'd going
  insert into public.plan_rsvps (plan_id, user_id, status)
  values (v_id, auth.uid(), 'going')
  on conflict (plan_id, user_id) do nothing;

  return v_id;
end $$;

create or replace function public.rsvp_plan(p_plan_id uuid, p_status text)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_status not in ('going','maybe','declined') then raise exception 'invalid_status'; end if;
  insert into public.plan_rsvps (plan_id, user_id, status)
  values (p_plan_id, auth.uid(), p_status)
  on conflict (plan_id, user_id) do update set status = excluded.status, created_at = now();
end $$;

create or replace function public.get_plans_at_venue(p_venue_id uuid)
returns table (
  id uuid, owner_id uuid, owner_name text, owner_photo text,
  venue_id uuid, venue_name text,
  title text, description text, when_at timestamptz, max_attendees int,
  going_count int, maybe_count int, my_status text
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select
    pl.id, pl.owner_id, op.name, (select ph.public_url from public.photos ph where ph.user_id = op.id order by ph.ordering limit 1),
    pl.venue_id, v.name,
    pl.title, pl.description, pl.when_at, pl.max_attendees,
    coalesce((select count(*) from public.plan_rsvps r where r.plan_id = pl.id and r.status='going'),0)::int,
    coalesce((select count(*) from public.plan_rsvps r where r.plan_id = pl.id and r.status='maybe'),0)::int,
    (select status from public.plan_rsvps r where r.plan_id = pl.id and r.user_id = auth.uid())
  from public.plans pl
  join public.profiles op on op.id = pl.owner_id
  left join public.venues v on v.id = pl.venue_id
  where pl.venue_id = p_venue_id
    and pl.expires_at > now()
  order by pl.when_at asc
  limit 50;
$$;

create or replace function public.get_my_plans()
returns table (
  id uuid, owner_id uuid, owner_name text, owner_photo text,
  venue_id uuid, venue_name text,
  title text, description text, when_at timestamptz, max_attendees int,
  going_count int, maybe_count int, my_status text, am_i_owner boolean
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with mine as (
    select pl.id as plan_id from public.plans pl where pl.owner_id = auth.uid()
    union
    select r.plan_id from public.plan_rsvps r where r.user_id = auth.uid()
  )
  select
    pl.id, pl.owner_id, op.name, (select ph.public_url from public.photos ph where ph.user_id = op.id order by ph.ordering limit 1),
    pl.venue_id, v.name,
    pl.title, pl.description, pl.when_at, pl.max_attendees,
    coalesce((select count(*) from public.plan_rsvps r where r.plan_id = pl.id and r.status='going'),0)::int,
    coalesce((select count(*) from public.plan_rsvps r where r.plan_id = pl.id and r.status='maybe'),0)::int,
    (select status from public.plan_rsvps r where r.plan_id = pl.id and r.user_id = auth.uid()),
    (pl.owner_id = auth.uid())
  from public.plans pl
  join mine m on m.plan_id = pl.id
  join public.profiles op on op.id = pl.owner_id
  left join public.venues v on v.id = pl.venue_id
  where pl.expires_at > now()
  order by pl.when_at asc;
$$;

revoke execute on function public.create_plan(uuid, text, timestamptz, text, int, text) from anon;
revoke execute on function public.rsvp_plan(uuid, text) from anon;
revoke execute on function public.get_plans_at_venue(uuid) from anon;
revoke execute on function public.get_my_plans() from anon;
grant execute on function public.create_plan(uuid, text, timestamptz, text, int, text) to authenticated;
grant execute on function public.rsvp_plan(uuid, text) to authenticated;
grant execute on function public.get_plans_at_venue(uuid) to authenticated;
grant execute on function public.get_my_plans() to authenticated;

-- ═════════════════════════ SET 5: Chat++ ═════════════════════════════

-- Add 'voice' to message kinds. Existing 'kind' column is text (per schema.sql);
-- update the check constraint to include 'voice'.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'messages_kind_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages drop constraint messages_kind_check;
  end if;
end $$;
alter table public.messages
  add constraint messages_kind_check check (kind in ('text','photo','icebreaker','voice'));

-- Reply quotes
alter table public.messages
  add column if not exists reply_to uuid references public.messages(id) on delete set null,
  add column if not exists voice_url text,
  add column if not exists voice_duration_ms int;

-- Reactions
create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  emoji      text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists message_reactions_msg_idx on public.message_reactions (message_id);

alter table public.message_reactions enable row level security;

drop policy if exists "reactions read in match" on public.message_reactions;
create policy "reactions read in match" on public.message_reactions
  for select to authenticated using (
    exists (
      select 1 from public.messages msg
      join public.matches m on m.id = msg.match_id
      where msg.id = message_reactions.message_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

drop policy if exists "reactions write own" on public.message_reactions;
create policy "reactions write own" on public.message_reactions
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.messages msg
      join public.matches m on m.id = msg.match_id
      where msg.id = message_reactions.message_id
        and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

drop policy if exists "reactions delete own" on public.message_reactions;
create policy "reactions delete own" on public.message_reactions
  for delete to authenticated using (user_id = auth.uid());

-- Voice storage bucket
insert into storage.buckets (id, name, public)
  values ('voice', 'voice', true)
  on conflict (id) do nothing;

drop policy if exists "voice upload own folder" on storage.objects;
create policy "voice upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "voice read all" on storage.objects;
create policy "voice read all" on storage.objects
  for select to authenticated using (bucket_id = 'voice');

drop policy if exists "voice delete own folder" on storage.objects;
create policy "voice delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

-- ═════════════════════ SET 6: Profile richness + Trust ═══════════════

alter table public.profiles
  add column if not exists height_cm int check (height_cm is null or height_cm between 120 and 230),
  add column if not exists job text check (job is null or char_length(job) <= 60),
  add column if not exists education text check (education is null or char_length(education) <= 80),
  add column if not exists instagram text check (instagram is null or char_length(instagram) <= 40),
  add column if not exists spotify_top jsonb not null default '[]'::jsonb,
  add column if not exists verified_selfie boolean not null default false,
  add column if not exists verified_selfie_at timestamptz;

-- Mark me verified RPC (mock — in production this is set by a verifier service)
create or replace function public.mark_self_verified()
returns void
language sql security invoker set search_path = public, pg_temp
as $$
  update public.profiles
    set verified_selfie = true, verified_selfie_at = now(), verified = true
    where id = auth.uid();
$$;
revoke execute on function public.mark_self_verified() from anon;
grant execute on function public.mark_self_verified() to authenticated;
