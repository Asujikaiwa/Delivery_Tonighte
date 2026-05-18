/**
 * Realtime subscription helpers. Each function returns the channel so the
 * caller can `.unsubscribe()` on cleanup (e.g. inside a useEffect).
 *
 * Pattern: we listen to Postgres `INSERT`/`UPDATE`/`DELETE` events on the
 * tables the user is allowed to see (RLS still applies — they can't subscribe
 * to other people's chats).
 */

import { supabase } from './supabase';
import type { MatchRow, MessageRow } from './database.types';

/**
 * Subscribe to messages within a single match. Returns the realtime channel
 * — call `.unsubscribe()` to clean up.
 */
export function subscribeMatchMessages(
  matchId: string,
  onMessage: (msg: MessageRow) => void,
) {
  return supabase
    .channel(`messages:${matchId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
      (payload) => onMessage(payload.new as MessageRow),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
      (payload) => onMessage(payload.new as MessageRow),
    )
    .subscribe();
}

/**
 * Subscribe to new matches involving the current user. Triggered when the
 * server's `maybe_create_match()` trigger fires after a mutual like.
 */
export function subscribeNewMatches(
  userId: string,
  onMatch: (match: MatchRow) => void,
) {
  return supabase
    .channel(`matches:${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'matches', filter: `user_a=eq.${userId}` },
      (payload) => onMatch(payload.new as MatchRow),
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'matches', filter: `user_b=eq.${userId}` },
      (payload) => onMatch(payload.new as MatchRow),
    )
    .subscribe();
}

/**
 * Presence — broadcast "I'm typing in this match". The other client listens
 * for the same channel name. We don't persist typing state in the DB; it's
 * pure ephemeral broadcast.
 */
export function typingChannel(matchId: string, userId: string) {
  const channel = supabase.channel(`typing:${matchId}`, {
    config: { presence: { key: userId } },
  });
  return {
    channel,
    broadcastTyping: (isTyping: boolean) =>
      channel.send({ type: 'broadcast', event: 'typing', payload: { userId, isTyping } }),
  };
}
