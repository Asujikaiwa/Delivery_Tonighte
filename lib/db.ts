/**
 * Typed query helpers that wrap raw supabase-js calls.
 *
 * Each helper does ONE thing — easier to test, easier to migrate later if we
 * swap backends. Errors are thrown (not returned), so callers can rely on
 * try/catch or the React Query `error` callback.
 */

import { supabase } from './supabase';
import type {
  ProfileRow, PhotoRow, MatchRow, MessageRow, SwipeAction, MessageKind,
  NearbyVenueRpcRow, TonightDeckRpcRow, CheckinResultRpcRow, VenueByQrRpcRow,
  Mood, IncomingWaveRpcRow, SendWaveRpcRow, AdmirerRpcRow, MatchStoriesRpcRow,
  PlanRpcRow, MyPlanRpcRow, RsvpStatus, PlanVisibility, ReactionRow,
  PurchaseProvider, PeekVenueRpcRow,
} from './database.types';

// ─── Profiles ────────────────────────────────────────────────────────

export async function getMyProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateMyProfile(
  userId: string,
  patch: Partial<ProfileRow>,
): Promise<ProfileRow> {
  const { data, error } = await supabase
    .from('profiles').update(patch).eq('id', userId).select().single();
  if (error) throw error;
  return data;
}

/** A deck row as returned by the `get_deck` RPC (server-computed). */
export interface DeckRow {
  id: string;
  name: string;
  age: number;
  bio: string;
  gender: string | null;
  verified: boolean;
  interests: string[];
  boost_until: string | null;
  distance_km: number | null;
  online: boolean;
  photos: { id: string; public_url: string; ordering: number }[];
}

/**
 * Discovery query — delegated to the `get_deck` Postgres RPC. The server
 * excludes self / already-swiped / blocked (both directions) / paused, then
 * computes real distance via PostGIS and orders boosted → nearest → recent.
 * One round trip instead of three, and it scales via the existing indexes.
 */
export async function fetchDeck(opts: {
  ageMin: number;
  ageMax: number;
  maxDistanceKm?: number | null;
  onlineOnly?: boolean;
  limit?: number;
}): Promise<DeckRow[]> {
  const { data, error } = await supabase.rpc('get_deck', {
    p_age_min: opts.ageMin,
    p_age_max: opts.ageMax,
    p_max_distance_km: opts.maxDistanceKm ?? null,
    p_online_only: opts.onlineOnly ?? false,
    p_limit: opts.limit ?? 30,
  });
  if (error) throw error;
  return (data ?? []) as DeckRow[];
}

/** Bump my `last_seen` — lightweight presence heartbeat. */
export async function touchLastSeen(): Promise<void> {
  await supabase.rpc('touch_last_seen');
}

// ─── Swipes ──────────────────────────────────────────────────────────

export async function recordSwipe(opts: {
  swiperId: string;
  swipedId: string;
  action: SwipeAction;
}): Promise<{ matched: MatchRow | null }> {
  const { error } = await supabase.from('swipes').insert({
    swiper_id: opts.swiperId,
    swiped_id: opts.swipedId,
    action: opts.action,
  });
  if (error) throw error;

  // The DB trigger creates a match if the other user already liked us.
  // We then fetch any match that includes both IDs to know if one was made.
  if (opts.action === 'pass') return { matched: null };

  const pair = [opts.swiperId, opts.swipedId].sort().join('_');
  const { data: match, error: mErr } = await supabase
    .from('matches').select('*').eq('pair', pair).maybeSingle();
  if (mErr) throw mErr;

  return { matched: match };
}

// ─── Matches ─────────────────────────────────────────────────────────

export async function fetchMyMatches(userId: string): Promise<MatchRow[]> {
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .or(`user_a.eq.${userId},user_b.eq.${userId}`)
    .order('last_message_at', { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data ?? [];
}

/** A match row enriched with the OTHER person's profile, unread count and
 *  online status — returned by the `get_my_matches` RPC. */
export interface EnrichedMatchRow {
  id: string;
  other_id: string;
  name: string;
  age: number;
  photo: string | null;
  matched_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  super_like: boolean;
  unread: number;
  online: boolean;
}

/**
 * Matches list with everything the UI needs in one call: the other person's
 * name + cover photo (so the screen no longer depends on the deck cache),
 * unread message count, and live online status.
 */
export async function fetchMyMatchesEnriched(): Promise<EnrichedMatchRow[]> {
  const { data, error } = await supabase.rpc('get_my_matches');
  if (error) throw error;
  return (data ?? []) as EnrichedMatchRow[];
}

export async function unmatch(matchId: string): Promise<void> {
  const { error } = await supabase.from('matches').delete().eq('id', matchId);
  if (error) throw error;
}

// ─── Messages ────────────────────────────────────────────────────────

export async function fetchMessages(matchId: string): Promise<MessageRow[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('match_id', matchId)
    .order('sent_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function sendMessage(opts: {
  matchId: string;
  senderId: string;
  text: string;
  kind?: MessageKind;
  photoUrl?: string;
}): Promise<MessageRow> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      match_id: opts.matchId,
      sender_id: opts.senderId,
      kind: opts.kind ?? 'text',
      text: opts.text,
      photo_url: opts.photoUrl ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markMessagesRead(opts: {
  matchId: string;
  receiverId: string;
}): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('match_id', opts.matchId)
    .neq('sender_id', opts.receiverId)
    .is('read_at', null);
  if (error) throw error;
}

// ─── Blocks / Reports ────────────────────────────────────────────────

export async function blockUser(opts: { blockerId: string; blockedId: string }): Promise<void> {
  const { error } = await supabase
    .from('blocks').insert({ blocker_id: opts.blockerId, blocked_id: opts.blockedId });
  if (error) throw error;
}

export async function reportUser(opts: {
  reporterId: string;
  reportedId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    reporter_id: opts.reporterId,
    reported_id: opts.reportedId,
    reason: opts.reason,
    details: opts.details ?? '',
  });
  if (error) throw error;
}

// ─── Venues / Tonight ────────────────────────────────────────────────

export async function fetchNearbyVenues(opts: {
  lat: number;
  lng: number;
  radiusKm?: number;
  limit?: number;
}): Promise<NearbyVenueRpcRow[]> {
  const { data, error } = await supabase.rpc('get_nearby_venues', {
    p_lat: opts.lat,
    p_lng: opts.lng,
    p_radius_km: opts.radiusKm ?? 10,
    p_limit: opts.limit ?? 25,
  });
  if (error) throw error;
  return (data ?? []) as NearbyVenueRpcRow[];
}

export async function checkInVenue(opts: {
  venueId: string;
  lat: number;
  lng: number;
  hours?: number;
}): Promise<CheckinResultRpcRow | null> {
  const { data, error } = await supabase.rpc('check_in_venue', {
    p_venue_id: opts.venueId,
    p_lat: opts.lat,
    p_lng: opts.lng,
    p_hours: opts.hours ?? 4,
  });
  if (error) throw error;
  return (data?.[0] ?? null) as CheckinResultRpcRow | null;
}

export async function checkInByQr(qrToken: string, hours: number = 4): Promise<CheckinResultRpcRow | null> {
  const { data, error } = await supabase.rpc('check_in_by_qr', {
    p_qr_token: qrToken,
    p_hours: hours,
  });
  if (error) throw error;
  return (data?.[0] ?? null) as CheckinResultRpcRow | null;
}

export async function checkOutVenue(): Promise<void> {
  const { error } = await supabase.rpc('check_out_venue');
  if (error) throw error;
}

export async function fetchTonightDeck(limit: number = 30): Promise<TonightDeckRpcRow[]> {
  const { data, error } = await supabase.rpc('get_tonight_deck', { p_limit: limit });
  if (error) throw error;
  return (data ?? []) as TonightDeckRpcRow[];
}

export async function fetchVenueByQr(qrToken: string): Promise<VenueByQrRpcRow | null> {
  const { data, error } = await supabase.rpc('get_venue_by_qr', { p_qr_token: qrToken });
  if (error) throw error;
  return (data?.[0] ?? null) as VenueByQrRpcRow | null;
}


// ─── Tonight social: waves + mood ────────────────────────────────────

export async function sendWave(receiverId: string, message: string = ''): Promise<SendWaveRpcRow | null> {
  const { data, error } = await supabase.rpc('send_wave', {
    p_receiver_id: receiverId,
    p_message: message,
  });
  if (error) throw error;
  return (data?.[0] ?? null) as SendWaveRpcRow | null;
}

export async function fetchIncomingWaves(): Promise<IncomingWaveRpcRow[]> {
  const { data, error } = await supabase.rpc('get_incoming_waves');
  if (error) throw error;
  return (data ?? []) as IncomingWaveRpcRow[];
}

export async function markWavesRead(): Promise<void> {
  const { error } = await supabase.rpc('mark_waves_read');
  if (error) throw error;
}

export async function setMood(mood: Mood | null): Promise<void> {
  const { error } = await supabase.rpc('set_mood', { p_mood: mood });
  if (error) throw error;
}

// ─── Engagement: push + admirers ─────────────────────────────────────

export async function registerPushToken(token: string): Promise<void> {
  const { error } = await supabase.rpc('register_push_token', { p_token: token });
  if (error) throw error;
}

export async function fetchAdmirers(): Promise<AdmirerRpcRow[]> {
  const { data, error } = await supabase.rpc('get_admirers');
  if (error) throw error;
  return (data ?? []) as AdmirerRpcRow[];
}

export async function countAdmirers(): Promise<number> {
  const { data, error } = await supabase.rpc('count_admirers');
  if (error) throw error;
  return (data as number | null) ?? 0;
}

// ─── Discovery polish: stories ───────────────────────────────────────

export async function fetchStoriesFromMatches(): Promise<MatchStoriesRpcRow[]> {
  const { data, error } = await supabase.rpc('get_stories_from_matches');
  if (error) throw error;
  return (data ?? []) as MatchStoriesRpcRow[];
}


// ─── Plans tonight ──────────────────────────────────────────────────

export async function createPlan(opts: {
  venueId: string | null;
  title: string;
  when: string;
  description?: string;
  maxAttendees?: number;
  visibility?: PlanVisibility;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_plan', {
    p_venue_id: opts.venueId,
    p_title: opts.title,
    p_when: opts.when,
    p_description: opts.description ?? '',
    p_max_attendees: opts.maxAttendees ?? 6,
    p_visibility: opts.visibility ?? 'matches',
  });
  if (error) throw error;
  return data as unknown as string;
}

export async function rsvpPlan(planId: string, status: RsvpStatus): Promise<void> {
  const { error } = await supabase.rpc('rsvp_plan', { p_plan_id: planId, p_status: status });
  if (error) throw error;
}

export async function fetchPlansAtVenue(venueId: string): Promise<PlanRpcRow[]> {
  const { data, error } = await supabase.rpc('get_plans_at_venue', { p_venue_id: venueId });
  if (error) throw error;
  return (data ?? []) as PlanRpcRow[];
}

export async function fetchMyPlans(): Promise<MyPlanRpcRow[]> {
  const { data, error } = await supabase.rpc('get_my_plans');
  if (error) throw error;
  return (data ?? []) as MyPlanRpcRow[];
}

// ─── Chat++ ─────────────────────────────────────────────────────────

export async function toggleReaction(opts: {
  messageId: string;
  userId: string;
  emoji: string;
}): Promise<void> {
  // delete-if-exists semantics: try to delete; if nothing deleted, insert.
  const { data: deleted, error: delErr } = await supabase
    .from('message_reactions')
    .delete()
    .eq('message_id', opts.messageId)
    .eq('user_id', opts.userId)
    .eq('emoji', opts.emoji)
    .select();
  if (delErr) throw delErr;
  if (deleted && deleted.length > 0) return;
  const { error: insErr } = await supabase
    .from('message_reactions')
    .insert({ message_id: opts.messageId, user_id: opts.userId, emoji: opts.emoji });
  if (insErr) throw insErr;
}

export async function fetchReactionsForMatch(matchId: string): Promise<ReactionRow[]> {
  const { data, error } = await supabase
    .from('message_reactions')
    .select('*, messages!inner(match_id)')
    .eq('messages.match_id', matchId);
  if (error) throw error;
  return ((data ?? []) as unknown as ReactionRow[]);
}

export async function sendVoiceMessage(opts: {
  matchId: string;
  senderId: string;
  voiceUrl: string;
  durationMs: number;
  replyTo?: string;
}): Promise<MessageRow> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      match_id: opts.matchId,
      sender_id: opts.senderId,
      kind: 'voice',
      text: '',
      voice_url: opts.voiceUrl,
      voice_duration_ms: opts.durationMs,
      reply_to: opts.replyTo ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ─── Profile richness / trust ────────────────────────────────────────

export async function markSelfVerified(): Promise<void> {
  const { error } = await supabase.rpc('mark_self_verified');
  if (error) throw error;
}


// ─── Revenue: subscriptions + consumables ────────────────────────────

export async function recordPurchase(opts: {
  sku: string;
  amountCents: number;
  currency?: string;
  provider?: PurchaseProvider;
  providerRef?: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('record_purchase', {
    p_sku: opts.sku,
    p_amount_cents: opts.amountCents,
    p_currency: opts.currency ?? 'USD',
    p_provider: opts.provider ?? 'mock',
    p_provider_ref: opts.providerRef ?? null,
  });
  if (error) throw error;
  return data as unknown as string;
}

export async function spendRose(opts: {
  receiverId: string;
  matchId?: string | null;
  message?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('spend_rose', {
    p_receiver_id: opts.receiverId,
    p_match_id: opts.matchId ?? null,
    p_message: opts.message ?? '',
  });
  if (error) throw error;
  return data as unknown as string;
}

export async function startSpotlight(minutes: number = 30): Promise<string> {
  const { data, error } = await supabase.rpc('start_spotlight', { p_minutes: minutes });
  if (error) throw error;
  return data as unknown as string;
}

export async function promotePlan(planId: string): Promise<string> {
  const { data, error } = await supabase.rpc('promote_plan', { p_plan_id: planId });
  if (error) throw error;
  return data as unknown as string;
}

export async function peekVenue(venueId: string, limit: number = 20): Promise<PeekVenueRpcRow[]> {
  const { data, error } = await supabase.rpc('peek_venue', { p_venue_id: venueId, p_limit: limit });
  if (error) throw error;
  return (data ?? []) as PeekVenueRpcRow[];
}

export async function unlockAdmirer(admirerId: string): Promise<void> {
  const { error } = await supabase.rpc('unlock_admirer', { p_admirer_id: admirerId });
  if (error) throw error;
}


// ─── Revenue extras: power hour / recover / travel / incognito / tip ─

export async function spendPowerHour(): Promise<string> {
  const { data, error } = await supabase.rpc('spend_power_hour');
  if (error) throw error;
  return data as unknown as string;
}

export async function recoverMatch(otherId: string): Promise<string> {
  const { data, error } = await supabase.rpc('recover_match', { p_other_id: otherId });
  if (error) throw error;
  return data as unknown as string;
}

export async function startTravelMode(opts: { lat: number; lng: number; days?: number }): Promise<string> {
  const { data, error } = await supabase.rpc('start_travel_mode', {
    p_lat: opts.lat, p_lng: opts.lng, p_days: opts.days ?? 1,
  });
  if (error) throw error;
  return data as unknown as string;
}

export async function stopTravelMode(): Promise<void> {
  const { error } = await supabase.rpc('stop_travel_mode');
  if (error) throw error;
}

export async function startIncognito(days: number = 1): Promise<string> {
  const { data, error } = await supabase.rpc('start_incognito', { p_days: days });
  if (error) throw error;
  return data as unknown as string;
}

export async function stopIncognito(): Promise<void> {
  const { error } = await supabase.rpc('stop_incognito');
  if (error) throw error;
}

export async function sendTip(opts: {
  receiverId: string;
  amountCents: number;
  matchId?: string | null;
  message?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('send_tip', {
    p_receiver_id: opts.receiverId,
    p_amount_cents: opts.amountCents,
    p_match_id: opts.matchId ?? null,
    p_message: opts.message ?? '',
  });
  if (error) throw error;
  return data as unknown as string;
}


// ─── Revenue expansion: gifts, stickers, themes, read receipts, looking-for ─

export async function giftSubscription(opts: {
  receiverId: string;
  sku: string;
  amountCents: number;
  message?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('gift_subscription', {
    p_receiver_id: opts.receiverId,
    p_sku: opts.sku,
    p_amount_cents: opts.amountCents,
    p_message: opts.message ?? '',
  });
  if (error) throw error;
  return data as unknown as string;
}

export async function buyStickerPack(packId: string): Promise<void> {
  const { error } = await supabase.rpc('buy_sticker_pack', { p_pack_id: packId });
  if (error) throw error;
}

export async function buyChatTheme(themeId: string): Promise<void> {
  const { error } = await supabase.rpc('buy_chat_theme', { p_theme_id: themeId });
  if (error) throw error;
}

export async function buyProfileTheme(themeId: string): Promise<void> {
  const { error } = await supabase.rpc('buy_profile_theme', { p_theme_id: themeId });
  if (error) throw error;
}

export async function enableReadReceipts(months: number = 1): Promise<string> {
  const { data, error } = await supabase.rpc('enable_read_receipts', { p_months: months });
  if (error) throw error;
  return data as unknown as string;
}

export async function promoteLookingFor(text: string): Promise<string> {
  const { data, error } = await supabase.rpc('promote_looking_for', { p_text: text });
  if (error) throw error;
  return data as unknown as string;
}

export async function sendStickerMessage(opts: {
  matchId: string;
  senderId: string;
  stickerId: string;
}): Promise<MessageRow> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      match_id: opts.matchId,
      sender_id: opts.senderId,
      kind: 'sticker',
      text: '',
      sticker_id: opts.stickerId,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}


// ─── Events (ticketed parties) ──────────────────────────────────────

import type { UpcomingEventRpcRow, MyTicketRpcRow } from './database.types';

export async function createEvent(opts: {
  venueId: string | null;
  title: string;
  when: string;
  ends: string;
  priceCents: number;
  capacity: number;
  description?: string;
  coverPhotoUrl?: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_event', {
    p_venue_id: opts.venueId,
    p_title: opts.title,
    p_when: opts.when,
    p_ends: opts.ends,
    p_price_cents: opts.priceCents,
    p_capacity: opts.capacity,
    p_description: opts.description ?? '',
    p_cover_photo_url: opts.coverPhotoUrl ?? null,
  });
  if (error) throw error;
  return data as unknown as string;
}

export async function buyEventTicket(eventId: string): Promise<{ ticket_id: string; code: string } | null> {
  const { data, error } = await supabase.rpc('buy_event_ticket', { p_event_id: eventId });
  if (error) throw error;
  return (data?.[0] ?? null) as { ticket_id: string; code: string } | null;
}

export async function fetchUpcomingEvents(venueId: string | null = null, limit: number = 25): Promise<UpcomingEventRpcRow[]> {
  const { data, error } = await supabase.rpc('get_upcoming_events', { p_venue_id: venueId, p_limit: limit });
  if (error) throw error;
  return (data ?? []) as UpcomingEventRpcRow[];
}

export async function fetchMyTickets(): Promise<MyTicketRpcRow[]> {
  const { data, error } = await supabase.rpc('get_my_tickets');
  if (error) throw error;
  return (data ?? []) as MyTicketRpcRow[];
}
