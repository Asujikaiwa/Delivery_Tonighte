-- ─────────────────────────────────────────────────────────────────────
-- Migration 008: Ticketed Events
--   • ToNighte / partnered venues host paid events with limited capacity
--   • Users buy tickets in-app; revenue split with host (creator economy)
--   • Events auto-appear on Tonight tab + venue carousel
-- Run in Supabase Dashboard → SQL Editor → Run
-- ─────────────────────────────────────────────────────────────────────

create table if not exists public.events (
  id              uuid primary key default gen_random_uuid(),
  host_id         uuid not null references auth.users(id) on delete cascade,
  venue_id        uuid references public.venues(id) on delete set null,
  title           text not null check (char_length(title) between 1 and 80),
  description     text not null default '' check (char_length(description) <= 500),
  cover_photo_url text,
  when_at         timestamptz not null,
  ends_at         timestamptz not null,
  price_cents     int not null check (price_cents between 0 and 100000),
  currency        text not null default 'USD',
  capacity        int not null check (capacity between 1 and 5000),
  tickets_sold    int not null default 0 check (tickets_sold >= 0),
  status          text not null default 'published' check (status in ('draft','published','cancelled')),
  created_at      timestamptz not null default now()
);
create index if not exists events_venue_when_idx on public.events (venue_id, when_at);
create index if not exists events_host_idx on public.events (host_id, when_at desc);

alter table public.events enable row level security;
drop policy if exists "events read published" on public.events;
create policy "events read published" on public.events
  for select to authenticated using (status = 'published' or host_id = auth.uid());
drop policy if exists "events insert own" on public.events;
create policy "events insert own" on public.events
  for insert to authenticated with check (host_id = auth.uid());
drop policy if exists "events update own" on public.events;
create policy "events update own" on public.events
  for update to authenticated using (host_id = auth.uid());

-- ═══════════════════════ Tickets ═════════════════════════════════════
create table if not exists public.event_tickets (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events(id) on delete cascade,
  buyer_id      uuid not null references auth.users(id) on delete cascade,
  amount_cents  int not null,
  currency      text not null default 'USD',
  code          text not null unique default encode(gen_random_bytes(6), 'hex'),
  redeemed_at   timestamptz,
  refunded_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists tickets_event_idx on public.event_tickets (event_id);
create index if not exists tickets_buyer_idx on public.event_tickets (buyer_id, created_at desc);

alter table public.event_tickets enable row level security;
drop policy if exists "tickets read own or host" on public.event_tickets;
create policy "tickets read own or host" on public.event_tickets
  for select to authenticated using (
    buyer_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.host_id = auth.uid())
  );

-- ═══════════════════════ RPCs ════════════════════════════════════════

create or replace function public.create_event(
  p_venue_id uuid, p_title text, p_when timestamptz, p_ends timestamptz,
  p_price_cents int, p_capacity int,
  p_description text default '', p_cover_photo_url text default null
)
returns uuid
language plpgsql security invoker set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_when < now() then raise exception 'when_in_past'; end if;
  if p_ends <= p_when then raise exception 'ends_before_start'; end if;

  insert into public.events (host_id, venue_id, title, description, cover_photo_url, when_at, ends_at, price_cents, capacity)
  values (auth.uid(), p_venue_id, p_title, coalesce(p_description,''), p_cover_photo_url, p_when, p_ends, p_price_cents, p_capacity)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.buy_event_ticket(p_event_id uuid)
returns table (ticket_id uuid, code text)
language plpgsql security invoker set search_path = public, pg_temp
as $$
declare
  v_price int;
  v_capacity int;
  v_sold int;
  v_status text;
  v_ticket_id uuid;
  v_code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select price_cents, capacity, tickets_sold, status
    into v_price, v_capacity, v_sold, v_status
    from public.events where id = p_event_id for update;
  if v_price is null then raise exception 'event_not_found'; end if;
  if v_status <> 'published' then raise exception 'event_not_open'; end if;
  if v_sold >= v_capacity then raise exception 'sold_out'; end if;

  -- Insert ticket (idempotent per buyer optional — for now allow multiple)
  insert into public.event_tickets (event_id, buyer_id, amount_cents)
  values (p_event_id, auth.uid(), v_price)
  returning id, code into v_ticket_id, v_code;

  update public.events set tickets_sold = tickets_sold + 1 where id = p_event_id;

  -- Mock-charge through purchases ledger (real flow: validate IAP receipt first)
  insert into public.purchases (user_id, sku, amount_cents, currency, provider, provider_ref)
  values (auth.uid(), 'event.ticket', v_price, 'USD', 'mock', v_ticket_id::text);

  return query select v_ticket_id, v_code;
end $$;

create or replace function public.get_upcoming_events(p_venue_id uuid default null, p_limit int default 25)
returns table (
  id uuid, host_id uuid, host_name text,
  venue_id uuid, venue_name text,
  title text, description text, cover_photo_url text,
  when_at timestamptz, ends_at timestamptz,
  price_cents int, currency text,
  capacity int, tickets_sold int,
  i_have_ticket boolean
)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select
    e.id, e.host_id, hp.name as host_name,
    e.venue_id, v.name as venue_name,
    e.title, e.description, e.cover_photo_url,
    e.when_at, e.ends_at,
    e.price_cents, e.currency,
    e.capacity, e.tickets_sold,
    exists (
      select 1 from public.event_tickets t
      where t.event_id = e.id and t.buyer_id = auth.uid() and t.refunded_at is null
    ) as i_have_ticket
  from public.events e
  join public.profiles hp on hp.id = e.host_id
  left join public.venues v on v.id = e.venue_id
  where e.status = 'published'
    and e.ends_at > now()
    and (p_venue_id is null or e.venue_id = p_venue_id)
  order by e.when_at asc
  limit greatest(1, least(p_limit, 100));
$$;

create or replace function public.get_my_tickets()
returns table (
  ticket_id uuid, code text, ticket_status text, purchased_at timestamptz,
  event_id uuid, title text, venue_name text, when_at timestamptz,
  cover_photo_url text, host_name text, amount_cents int
)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select
    t.id as ticket_id, t.code,
    case
      when t.refunded_at is not null then 'refunded'
      when t.redeemed_at is not null then 'redeemed'
      else 'active'
    end as ticket_status,
    t.created_at as purchased_at,
    e.id as event_id, e.title, v.name as venue_name, e.when_at,
    e.cover_photo_url, hp.name as host_name, t.amount_cents
  from public.event_tickets t
  join public.events e on e.id = t.event_id
  join public.profiles hp on hp.id = e.host_id
  left join public.venues v on v.id = e.venue_id
  where t.buyer_id = auth.uid()
  order by e.when_at desc;
$$;

revoke execute on function public.create_event(uuid, text, timestamptz, timestamptz, int, int, text, text) from anon;
revoke execute on function public.buy_event_ticket(uuid) from anon;
revoke execute on function public.get_upcoming_events(uuid, int) from anon;
revoke execute on function public.get_my_tickets() from anon;
grant execute on function public.create_event(uuid, text, timestamptz, timestamptz, int, int, text, text) to authenticated;
grant execute on function public.buy_event_ticket(uuid) to authenticated;
grant execute on function public.get_upcoming_events(uuid, int) to authenticated;
grant execute on function public.get_my_tickets() to authenticated;
