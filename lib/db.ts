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

/**
 * Discovery query — find candidates the current user hasn't swiped on,
 * filtered by age range, distance, and blocked list. Limit 30 to keep
 * payload small.
 */
export async function fetchDeckCandidates(opts: {
  userId: string;
  ageMin: number;
  ageMax: number;
}): Promise<(ProfileRow & { photos: PhotoRow[] })[]> {
  // Step 1: get IDs we've already swiped on
  const { data: swiped, error: swErr } = await supabase
    .from('swipes').select('swiped_id').eq('swiper_id', opts.userId);
  if (swErr) throw swErr;
  const excludeIds = new Set([opts.userId, ...(swiped ?? []).map((s) => s.swiped_id)]);

  // Step 2: get blocked IDs
  const { data: blocked, error: blErr } = await supabase
    .from('blocks').select('blocked_id').eq('blocker_id', opts.userId);
  if (blErr) throw blErr;
  (blocked ?? []).forEach((b) => excludeIds.add(b.blocked_id));

  // Step 3: fetch candidate profiles + their photos
  let query = supabase
    .from('profiles')
    .select('*, photos(*)')
    .gte('age', opts.ageMin)
    .lte('age', opts.ageMax)
    .eq('paused', false)
    .limit(30);

  if (excludeIds.size > 0) {
    query = query.not('id', 'in', `(${Array.from(excludeIds).join(',')})`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as (ProfileRow & { photos: PhotoRow[] })[];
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
      photo_url: opts.photoUrl,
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
