/**
 * App-wide state.
 *
 * This used to hold mock data; it now mirrors Supabase. The store keeps a
 * local cache of:
 *   • me — current user's profile (loaded once on session, kept fresh via updates)
 *   • candidates — discovery deck (paginated fetches)
 *   • matches — list (kept fresh via realtime)
 *   • messages — keyed by matchId (loaded on chat open, kept fresh via realtime)
 *   • history — local swipe history for undo (premium feature)
 *
 * Actions kick off Supabase calls. The store is updated optimistically so the
 * UI stays snappy; the server is the source of truth and realtime
 * subscriptions reconcile any drift.
 *
 * Catalogs (interests, icebreakers, report reasons) are static constants
 * that stay in this file so screens can import them without a network call.
 */

import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import * as db from '@/lib/db';
import type {
  ProfileRow,
  PhotoRow,
  MatchRow,
  MessageRow,
  SwipeAction,
} from '@/lib/database.types';

// ─── Public catalogs (no network) ────────────────────────────────────

export const INTEREST_OPTIONS = [
  'Cocktails', 'Vinyl', 'Karaoke', 'Ramen', 'Coffee',
  'Synthwave', 'House', 'Disco', 'Photography', 'Tattoos',
  'Late nights', 'Whiskey', 'Walks', 'Neon', 'Rooftop bars',
  'Live music',
] as const;

export const ICEBREAKER_PROMPTS = [
  "What's the last song that hijacked your week?",
  'Best late-night food spot — go.',
  'Pick: rooftop or basement bar?',
  "What's an underrated thing in our city?",
  "If we met tonight, what's the plan?",
] as const;

export const REPORT_REASONS = [
  'Inappropriate photos',
  'Harassment or abuse',
  'Spam or scam',
  'Fake profile',
  'Underage',
  'Other',
] as const;

// ─── View models (what screens consume) ──────────────────────────────

/** A candidate as the deck needs it. */
export interface Candidate {
  id: string;
  name: string;
  age: number;
  bio: string;
  distanceKm: number;
  photo: string;
  tags: string[];
  verified?: boolean;
}

/** A match enriched for the matches list / chat header. */
export interface Match {
  id: string;
  candidateId: string;
  matchedAt: number;
  online: boolean;
  lastMessage?: string;
  unread: number;
  superLiked?: boolean;
}

/** A chat message. */
export interface Message {
  id: string;
  matchId: string;
  from: 'me' | 'them';
  kind: 'text' | 'photo' | 'icebreaker';
  text: string;
  photoUrl?: string;
  sentAt: number;
  readAt?: number;
}

export interface Filters {
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  onlineOnly: boolean;
}

interface SwipeHistoryEntry {
  candidate: Candidate;
  action: SwipeAction;
  matchId?: string;
}

interface AppState {
  // user
  meId: string | null;
  me: ProfileRow | null;
  myPhotos: PhotoRow[];

  // discovery
  candidates: Candidate[];
  filters: Filters;
  history: SwipeHistoryEntry[];

  // matches/messages
  matches: Match[];
  messages: Record<string, Message[]>;

  admirersCount: number;

  // session bootstrap
  hydrate: (userId: string) => Promise<void>;
  refreshDeck: () => Promise<void>;
  refreshMatches: () => Promise<void>;
  refreshMessages: (matchId: string) => Promise<void>;

  // discovery actions
  likeCandidate: (id: string) => Promise<Match | null>;
  passCandidate: (id: string) => Promise<void>;
  superLikeCandidate: (id: string) => Promise<Match | null>;
  undoLastSwipe: () => Promise<SwipeHistoryEntry | null>;

  // chat actions
  sendMessage: (matchId: string, text: string) => Promise<void>;
  sendPhoto: (matchId: string, photoUrl: string) => Promise<void>;
  sendIcebreaker: (matchId: string, prompt: string) => Promise<void>;
  markRead: (matchId: string) => Promise<void>;
  unmatch: (matchId: string) => Promise<void>;

  // profile actions
  updateProfile: (patch: Partial<ProfileRow>) => Promise<void>;
  toggleInterest: (id: string) => Promise<void>;

  // settings
  setFilters: (patch: Partial<Filters>) => void;
  setPaused: (paused: boolean) => Promise<void>;
  startBoost: (durationMinutes: number) => Promise<void>;
  setPremium: (premium: boolean) => Promise<void>;
  block: (candidateId: string) => Promise<void>;
  report: (candidateId: string, reason: string) => Promise<void>;

  // realtime ingest (called from subscription callbacks)
  ingestMatch: (m: MatchRow) => void;
  ingestMessage: (msg: MessageRow) => void;
}

const DEFAULT_FILTERS: Filters = {
  ageMin: 21,
  ageMax: 35,
  maxDistanceKm: 25,
  onlineOnly: false,
};

// ─── Mappers — DB row → view model ───────────────────────────────────

function candidateOf(p: ProfileRow & { photos?: PhotoRow[] }): Candidate {
  const cover = p.photos?.sort((a, b) => a.ordering - b.ordering)[0];
  return {
    id: p.id,
    name: p.name,
    age: p.age,
    bio: p.bio,
    distanceKm: 0, // TODO: derive via PostGIS — server can return this
    photo: cover?.public_url ?? '',
    tags: p.interests ?? [],
    verified: p.verified,
  };
}

function matchOf(m: MatchRow, myId: string): Match {
  const otherId = m.user_a === myId ? m.user_b : m.user_a;
  return {
    id: m.id,
    candidateId: otherId,
    matchedAt: Date.parse(m.created_at),
    online: false, // TODO: derive from presence channel
    lastMessage: m.last_message_preview ?? undefined,
    unread: 0, // TODO: compute from unread messages
    superLiked: m.super_like,
  };
}

function messageOf(row: MessageRow, myId: string): Message {
  return {
    id: row.id,
    matchId: row.match_id,
    from: row.sender_id === myId ? 'me' : 'them',
    kind: row.kind,
    text: row.text,
    photoUrl: row.photo_url ?? undefined,
    sentAt: Date.parse(row.sent_at),
    readAt: row.read_at ? Date.parse(row.read_at) : undefined,
  };
}

// ─── Store ────────────────────────────────────────────────────────────

export const useAppStore = create<AppState>((set, get) => ({
  meId: null,
  me: null,
  myPhotos: [],

  candidates: [],
  filters: DEFAULT_FILTERS,
  history: [],

  matches: [],
  messages: {},

  admirersCount: 0,

  // ── Bootstrap ────────────────────────────────────────────────────
  hydrate: async (userId) => {
    set({ meId: userId });

    const me = await db.getMyProfile(userId);
    set({ me });

    // Load photos for my profile
    const { data: photos } = await supabase
      .from('photos').select('*').eq('user_id', userId)
      .order('ordering', { ascending: true });
    set({ myPhotos: photos ?? [] });

    await Promise.all([get().refreshDeck(), get().refreshMatches()]);
  },

  refreshDeck: async () => {
    const { meId, filters } = get();
    if (!meId) return;
    const rows = await db.fetchDeckCandidates({
      userId: meId, ageMin: filters.ageMin, ageMax: filters.ageMax,
    });
    set({ candidates: rows.map(candidateOf) });
  },

  refreshMatches: async () => {
    const { meId } = get();
    if (!meId) return;
    const rows = await db.fetchMyMatches(meId);
    set({ matches: rows.map((m) => matchOf(m, meId)) });
  },

  refreshMessages: async (matchId) => {
    const { meId } = get();
    if (!meId) return;
    const rows = await db.fetchMessages(matchId);
    set((s) => ({
      messages: { ...s.messages, [matchId]: rows.map((r) => messageOf(r, meId)) },
    }));
  },

  // ── Discovery ────────────────────────────────────────────────────
  likeCandidate: async (id) => {
    const { meId, candidates } = get();
    if (!meId) return null;
    const candidate = candidates.find((c) => c.id === id);
    if (!candidate) return null;

    // Optimistic: remove from deck immediately
    set((s) => ({
      candidates: s.candidates.filter((c) => c.id !== id),
    }));

    try {
      const { matched } = await db.recordSwipe({
        swiperId: meId, swipedId: id, action: 'like',
      });
      const match = matched ? matchOf(matched, meId) : null;
      set((s) => ({
        matches: match ? [match, ...s.matches] : s.matches,
        history: [{ candidate, action: 'like', matchId: match?.id }, ...s.history].slice(0, 20),
      }));
      return match;
    } catch (e) {
      // Roll back optimistic removal
      set((s) => ({ candidates: [candidate, ...s.candidates] }));
      throw e;
    }
  },

  passCandidate: async (id) => {
    const { meId, candidates } = get();
    if (!meId) return;
    const candidate = candidates.find((c) => c.id === id);
    if (!candidate) return;

    set((s) => ({ candidates: s.candidates.filter((c) => c.id !== id) }));
    try {
      await db.recordSwipe({ swiperId: meId, swipedId: id, action: 'pass' });
      set((s) => ({
        history: [{ candidate, action: 'pass' }, ...s.history].slice(0, 20),
      }));
    } catch (e) {
      set((s) => ({ candidates: [candidate, ...s.candidates] }));
      throw e;
    }
  },

  superLikeCandidate: async (id) => {
    const { meId, candidates, me } = get();
    if (!meId || !me || me.super_likes_remaining <= 0) return null;
    const candidate = candidates.find((c) => c.id === id);
    if (!candidate) return null;

    set((s) => ({
      candidates: s.candidates.filter((c) => c.id !== id),
      me: s.me ? { ...s.me, super_likes_remaining: s.me.super_likes_remaining - 1 } : null,
    }));

    try {
      const { matched } = await db.recordSwipe({
        swiperId: meId, swipedId: id, action: 'super',
      });
      // Decrement on the server
      await db.updateMyProfile(meId, { super_likes_remaining: me.super_likes_remaining - 1 });

      const match = matched ? matchOf(matched, meId) : null;
      set((s) => ({
        matches: match ? [match, ...s.matches] : s.matches,
        history: [{ candidate, action: 'super', matchId: match?.id }, ...s.history].slice(0, 20),
      }));
      return match;
    } catch (e) {
      set((s) => ({
        candidates: [candidate, ...s.candidates],
        me: s.me ? { ...s.me, super_likes_remaining: s.me.super_likes_remaining + 1 } : null,
      }));
      throw e;
    }
  },

  undoLastSwipe: async () => {
    const { history, me, meId } = get();
    if (!meId || !me || history.length === 0) return null;
    if (!me.is_premium && me.undos_remaining <= 0) return null;

    const [last, ...rest] = history;

    // Delete the swipe row + any match it created
    await supabase
      .from('swipes').delete()
      .eq('swiper_id', meId).eq('swiped_id', last.candidate.id);

    if (last.matchId) {
      await supabase.from('matches').delete().eq('id', last.matchId);
    }

    if (me.is_premium) {
      await db.updateMyProfile(meId, {
        undos_remaining: Math.max(0, me.undos_remaining - 1),
        super_likes_remaining:
          last.action === 'super' ? me.super_likes_remaining + 1 : me.super_likes_remaining,
      });
    }

    set((s) => ({
      history: rest,
      candidates: [last.candidate, ...s.candidates],
      matches: last.matchId ? s.matches.filter((m) => m.id !== last.matchId) : s.matches,
      me: s.me
        ? {
            ...s.me,
            undos_remaining: Math.max(0, s.me.undos_remaining - 1),
            super_likes_remaining:
              last.action === 'super' ? s.me.super_likes_remaining + 1 : s.me.super_likes_remaining,
          }
        : null,
    }));

    return last;
  },

  // ── Chat ─────────────────────────────────────────────────────────
  sendMessage: async (matchId, text) => {
    const { meId } = get();
    if (!meId) return;
    const row = await db.sendMessage({ matchId, senderId: meId, text });
    // The realtime channel will echo this back, but we add optimistically
    // for instant feedback in case the connection lags.
    get().ingestMessage(row);
  },

  sendPhoto: async (matchId, photoUrl) => {
    const { meId } = get();
    if (!meId) return;
    const row = await db.sendMessage({
      matchId, senderId: meId, text: '', kind: 'photo', photoUrl,
    });
    get().ingestMessage(row);
  },

  sendIcebreaker: async (matchId, prompt) => {
    const { meId } = get();
    if (!meId) return;
    const row = await db.sendMessage({
      matchId, senderId: meId, text: prompt, kind: 'icebreaker',
    });
    get().ingestMessage(row);
  },

  markRead: async (matchId) => {
    const { meId } = get();
    if (!meId) return;
    await db.markMessagesRead({ matchId, receiverId: meId });
    set((s) => ({
      matches: s.matches.map((m) => (m.id === matchId ? { ...m, unread: 0 } : m)),
    }));
  },

  unmatch: async (matchId) => {
    await db.unmatch(matchId);
    set((s) => {
      const next = { ...s.messages };
      delete next[matchId];
      return {
        matches: s.matches.filter((m) => m.id !== matchId),
        messages: next,
      };
    });
  },

  // ── Profile ──────────────────────────────────────────────────────
  updateProfile: async (patch) => {
    const { meId } = get();
    if (!meId) return;
    const updated = await db.updateMyProfile(meId, patch);
    set({ me: updated });
  },

  toggleInterest: async (id) => {
    const { me, meId } = get();
    if (!me || !meId) return;
    const has = me.interests.includes(id);
    const next = has
      ? me.interests.filter((i) => i !== id)
      : [...me.interests, id].slice(0, 8);
    await get().updateProfile({ interests: next });
  },

  // ── Settings ─────────────────────────────────────────────────────
  setFilters: (patch) => {
    set((s) => ({ filters: { ...s.filters, ...patch } }));
    // refresh the deck with the new filter window
    get().refreshDeck().catch(() => {});
  },

  setPaused: async (paused) => {
    await get().updateProfile({ paused });
  },

  startBoost: async (durationMinutes) => {
    const until = new Date(Date.now() + durationMinutes * 60_000).toISOString();
    await get().updateProfile({ boost_until: until });
  },

  setPremium: async (premium) => {
    await get().updateProfile({
      is_premium: premium,
      super_likes_remaining: premium ? 5 : 1,
      undos_remaining: premium ? 3 : 0,
    });
  },

  block: async (candidateId) => {
    const { meId } = get();
    if (!meId) return;
    await db.blockUser({ blockerId: meId, blockedId: candidateId });
    set((s) => ({
      candidates: s.candidates.filter((c) => c.id !== candidateId),
      matches: s.matches.filter((m) => m.candidateId !== candidateId),
    }));
  },

  report: async (candidateId, reason) => {
    const { meId } = get();
    if (!meId) return;
    await db.reportUser({ reporterId: meId, reportedId: candidateId, reason });
    await get().block(candidateId); // implicit block on report
  },

  // ── Realtime ingest ──────────────────────────────────────────────
  ingestMatch: (m) => {
    const { meId, matches } = get();
    if (!meId) return;
    if (matches.some((existing) => existing.id === m.id)) return;
    set((s) => ({ matches: [matchOf(m, meId), ...s.matches] }));
  },

  ingestMessage: (msg) => {
    const { meId } = get();
    if (!meId) return;
    const view = messageOf(msg, meId);
    set((s) => {
      const list = s.messages[msg.match_id] ?? [];
      // de-dupe by id
      if (list.some((m) => m.id === view.id)) {
        return {
          messages: {
            ...s.messages,
            [msg.match_id]: list.map((m) => (m.id === view.id ? view : m)),
          },
        };
      }
      return {
        messages: { ...s.messages, [msg.match_id]: [...list, view] },
      };
    });
  },
}));

// ─── Selectors ────────────────────────────────────────────────────────

/** Filtered deck — currently just identity since `fetchDeckCandidates`
 * already filters server-side. Kept as a selector for compatibility with
 * existing screens that call `useDeckCandidates()`. */
export function useDeckCandidates(): Candidate[] {
  return useAppStore((s) => s.candidates);
}

/** Hydrate a Match with its Candidate (look up via candidateId). */
export function useMatchWithCandidate(matchId: string) {
  return useAppStore((s) => {
    const match = s.matches.find((m) => m.id === matchId);
    if (!match) return null;
    const candidate = s.candidates.find((c) => c.id === match.candidateId) ?? null;
    return { match, candidate };
  });
}
