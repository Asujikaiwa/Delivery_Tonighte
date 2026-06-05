/**
 * Hand-rolled types mirroring supabase/schema.sql.
 *
 * IMPLEMENTATION NOTE: Row/Insert/Update are standalone type aliases (not
 * nested inside the `Database` interface). Self-references inside a single
 * interface resolve to `never` in TypeScript and break supabase-js's typed
 * client.
 */

export type SwipeAction = 'like' | 'pass' | 'super';
export type MessageKind = 'text' | 'photo' | 'icebreaker' | 'voice' | 'sticker';
export type Gender = 'm' | 'f' | 'nb' | 'other';
export type ShowMe = 'm' | 'f' | 'all';
export type ReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed';

export type ProfileRow = {
  id: string;
  name: string;
  age: number;
  city: string;
  bio: string;
  gender: Gender | null;
  show_me: ShowMe;
  location: unknown | null;
  is_premium: boolean;
  premium_until: string | null;
  verified: boolean;
  paused: boolean;
  boost_until: string | null;
  super_likes_remaining: number;
  undos_remaining: number;
  interests: string[];
  created_at: string;
  last_seen: string;
  updated_at: string;
  current_venue_id: string | null;
  checked_in_until: string | null;
  mood: Mood | null;
  mood_until: string | null;
  expo_push_token: string | null;
  notify_matches: boolean;
  notify_messages: boolean;
  notify_waves: boolean;
  prompts: ProfilePrompt[];
  height_cm: number | null;
  job: string | null;
  education: string | null;
  instagram: string | null;
  spotify_top: SpotifyTrack[];
  verified_selfie: boolean;
  verified_selfie_at: string | null;
  glow_tier: GlowTier;
  glow_until: string | null;
  roses_remaining: number;
  boosts_remaining: number;
  peeks_remaining: number;
  spotlight_until: string | null;
  power_hour_until: string | null;
  power_hours_remaining: number;
  travel_mode_until: string | null;
  travel_lat: number | null;
  travel_lng: number | null;
  incognito_until: string | null;
  recovers_remaining: number;
  owned_sticker_packs: string[];
  owned_chat_themes: string[];
  owned_profile_themes: string[];
  active_chat_theme: string | null;
  active_profile_theme: string | null;
  read_receipts_until: string | null;
  looking_for: string | null;
  looking_for_promoted_until: string | null;
  referral_code: string | null;
  referred_by_code: string | null;
  spotify_url: string | null;
};
export type ProfileInsert = Partial<ProfileRow> & { id: string; name: string; age: number };
export type ProfileUpdate = Partial<ProfileRow>;

export type PhotoRow = {
  id: string;
  user_id: string;
  storage_path: string;
  public_url: string;
  ordering: number;
  created_at: string;
};
export type PhotoInsert = Omit<PhotoRow, 'id' | 'created_at'> & { id?: string; created_at?: string };
export type PhotoUpdate = Partial<PhotoRow>;

export type SwipeRow = {
  id: string;
  swiper_id: string;
  swiped_id: string;
  action: SwipeAction;
  created_at: string;
};
export type SwipeInsert = Omit<SwipeRow, 'id' | 'created_at'> & { id?: string; created_at?: string };
export type SwipeUpdate = Partial<SwipeRow>;

export type MatchRow = {
  id: string;
  user_a: string;
  user_b: string;
  pair: string;
  super_like: boolean;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
};
export type MatchInsert = Omit<MatchRow, 'id' | 'pair' | 'created_at'> & { id?: string; created_at?: string };
export type MatchUpdate = Partial<MatchRow>;

export type MessageRow = {
  id: string;
  match_id: string;
  sender_id: string;
  kind: MessageKind;
  text: string;
  photo_url: string | null;
  voice_url: string | null;
  voice_duration_ms: number | null;
  reply_to: string | null;
  sticker_id: string | null;
  sent_at: string;
  read_at: string | null;
};
export type MessageInsert = Omit<MessageRow, 'id' | 'sent_at' | 'photo_url' | 'read_at' | 'voice_url' | 'voice_duration_ms' | 'reply_to' | 'sticker_id'> & {
  id?: string;
  sent_at?: string;
  photo_url?: string | null;
  read_at?: string | null;
  voice_url?: string | null;
  voice_duration_ms?: number | null;
  reply_to?: string | null;
  sticker_id?: string | null;
};
export type MessageUpdate = Partial<MessageRow>;

export type BlockRow = {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
};
export type BlockInsert = Omit<BlockRow, 'id' | 'created_at'> & { id?: string; created_at?: string };
export type BlockUpdate = Partial<BlockRow>;

export type ReportRow = {
  id: string;
  reporter_id: string;
  reported_id: string;
  reason: string;
  details: string;
  status: ReportStatus;
  created_at: string;
};
export type ReportInsert = Omit<ReportRow, 'id' | 'status' | 'created_at'> & {
  id?: string;
  status?: ReportStatus;
  created_at?: string;
};
export type ReportUpdate = Partial<ReportRow>;

export type DeckRpcRow = {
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
};

export type EnrichedMatchRpcRow = {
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
};

export type VenueType = 'bar' | 'club' | 'rooftop' | 'lounge' | 'speakeasy';

export type VenueRow = {
  id: string;
  name: string;
  slug: string;
  type: VenueType;
  address: string;
  location: unknown;
  cover_photo_url: string | null;
  qr_token: string;
  active: boolean;
  created_at: string;
};
export type VenueInsert = Omit<VenueRow, 'id' | 'qr_token' | 'active' | 'created_at'> & {
  id?: string;
  qr_token?: string;
  active?: boolean;
  created_at?: string;
};
export type VenueUpdate = Partial<VenueRow>;

export type NearbyVenueRpcRow = {
  id: string;
  name: string;
  slug: string;
  type: VenueType;
  address: string;
  cover_photo_url: string | null;
  distance_m: number;
  active_count: number;
};

export type TonightDeckRpcRow = DeckRpcRow & {
  venue_id: string;
  venue_name: string;
  mood: Mood | null;
  spotlight: boolean;
};

export type VenueByQrRpcRow = {
  id: string;
  name: string;
  slug: string;
  type: VenueType;
  address: string;
  cover_photo_url: string | null;
};

export type CheckinResultRpcRow = {
  venue_id: string;
  name: string;
  checked_in_until: string;
};

export type Mood = 'drinks' | 'dancing' | 'chatting' | 'open';

export type WaveRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  venue_id: string | null;
  message: string;
  read_at: string | null;
  created_at: string;
  expires_at: string;
};

export type IncomingWaveRpcRow = {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_photo: string | null;
  venue_id: string | null;
  venue_name: string | null;
  message: string;
  created_at: string;
  read_at: string | null;
};

export type SendWaveRpcRow = {
  id: string;
  receiver_id: string;
  venue_id: string | null;
  created_at: string;
};

export type AdmirerRpcRow = {
  id: string;
  name: string;
  age: number;
  photo: string | null;
  liked_at: string;
  super_like: boolean;
  rose: boolean;
  unlocked: boolean;
};

export type StoryItem = {
  id: string;
  public_url: string;
  caption: string;
  created_at: string;
  expires_at: string;
};

export type StoryRow = {
  id: string;
  user_id: string;
  storage_path: string;
  public_url: string;
  caption: string;
  venue_id: string | null;
  created_at: string;
  expires_at: string;
};

export type MatchStoriesRpcRow = {
  user_id: string;
  name: string;
  photo: string | null;
  stories: StoryItem[];
};

export type ProfilePrompt = { question: string; answer: string };

export type SpotifyTrack = { id: string; name: string; artist: string };

export type PlanVisibility = 'matches' | 'venue' | 'public';
export type RsvpStatus = 'going' | 'maybe' | 'declined';

export type PlanRpcRow = {
  id: string;
  owner_id: string;
  owner_name: string;
  owner_photo: string | null;
  venue_id: string | null;
  venue_name: string | null;
  title: string;
  description: string;
  when_at: string;
  max_attendees: number;
  going_count: number;
  maybe_count: number;
  my_status: RsvpStatus | null;
};

export type MyPlanRpcRow = PlanRpcRow & { am_i_owner: boolean };

export type ReactionRow = {
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type GlowTier = 'none' | 'plus' | 'spotlight';

export type PurchaseProvider = 'apple' | 'google' | 'stripe' | 'mock' | 'grant';
export type PurchaseStatus = 'pending' | 'completed' | 'refunded' | 'failed';

export type PurchaseRow = {
  id: string;
  user_id: string;
  sku: string;
  amount_cents: number;
  currency: string;
  provider: PurchaseProvider;
  provider_ref: string | null;
  status: PurchaseStatus;
  metadata: Record<string, unknown>;
  created_at: string;
  expires_at: string | null;
};

export type RoseRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  match_id: string | null;
  message: string;
  consumed_at: string | null;
  created_at: string;
};

export type AdmirerUnlockRow = {
  user_id: string;
  admirer_id: string;
  created_at: string;
};

export type PeekVenueRpcRow = {
  id: string;
  name: string;
  age: number;
  photo: string | null;
  online: boolean;
};

export type TipRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  match_id: string | null;
  amount_cents: number;
  currency: string;
  message: string;
  created_at: string;
};

export type GiftRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  sku: string;
  amount_cents: number;
  currency: string;
  message: string;
  redeemed_at: string | null;
  created_at: string;
};

export type EventStatus = 'draft' | 'published' | 'cancelled';

export type EventRow = {
  id: string;
  host_id: string;
  venue_id: string | null;
  title: string;
  description: string;
  cover_photo_url: string | null;
  when_at: string;
  ends_at: string;
  price_cents: number;
  currency: string;
  capacity: number;
  tickets_sold: number;
  status: EventStatus;
  created_at: string;
};

export type EventTicketRow = {
  id: string;
  event_id: string;
  buyer_id: string;
  amount_cents: number;
  currency: string;
  code: string;
  redeemed_at: string | null;
  refunded_at: string | null;
  created_at: string;
};

export type UpcomingEventRpcRow = {
  id: string;
  host_id: string;
  host_name: string;
  venue_id: string | null;
  venue_name: string | null;
  title: string;
  description: string;
  cover_photo_url: string | null;
  when_at: string;
  ends_at: string;
  price_cents: number;
  currency: string;
  capacity: number;
  tickets_sold: number;
  i_have_ticket: boolean;
};

export type MyTicketRpcRow = {
  ticket_id: string;
  code: string;
  ticket_status: 'active' | 'redeemed' | 'refunded';
  purchased_at: string;
  event_id: string;
  title: string;
  venue_name: string | null;
  when_at: string;
  cover_photo_url: string | null;
  host_name: string;
  amount_cents: number;
};

export interface Database {
  public: {
    Tables: {
      profiles: { Row: ProfileRow; Insert: ProfileInsert; Update: ProfileUpdate; Relationships: [] };
      photos:   { Row: PhotoRow;   Insert: PhotoInsert;   Update: PhotoUpdate;   Relationships: [] };
      swipes:   { Row: SwipeRow;   Insert: SwipeInsert;   Update: SwipeUpdate;   Relationships: [] };
      matches:  { Row: MatchRow;   Insert: MatchInsert;   Update: MatchUpdate;   Relationships: [] };
      messages: { Row: MessageRow; Insert: MessageInsert; Update: MessageUpdate; Relationships: [] };
      blocks:   { Row: BlockRow;   Insert: BlockInsert;   Update: BlockUpdate;   Relationships: [] };
      reports:  { Row: ReportRow;  Insert: ReportInsert;  Update: ReportUpdate;  Relationships: [] };
      venues:   { Row: VenueRow;   Insert: VenueInsert;   Update: VenueUpdate;   Relationships: [] };
      waves: {
        Row: WaveRow;
        Insert: Omit<WaveRow, 'id'|'created_at'|'expires_at'|'read_at'> & { id?: string; created_at?: string; expires_at?: string; read_at?: string | null };
        Update: Partial<WaveRow>;
        Relationships: [];
      };
      stories: {
        Row: StoryRow;
        Insert: Omit<StoryRow, 'id'|'created_at'|'expires_at'> & { id?: string; created_at?: string; expires_at?: string };
        Update: Partial<StoryRow>;
        Relationships: [];
      };
      plans: {
        Row: {
          id: string; owner_id: string; venue_id: string | null; title: string; description: string;
          when_at: string; max_attendees: number; visibility: PlanVisibility;
          created_at: string; expires_at: string;
        };
        Insert: { id?: string; owner_id: string; venue_id?: string | null; title: string; description?: string;
          when_at: string; max_attendees?: number; visibility?: PlanVisibility;
          created_at?: string; expires_at?: string };
        Update: Partial<{ title: string; description: string; when_at: string; max_attendees: number; visibility: PlanVisibility; venue_id: string | null }>;
        Relationships: [];
      };
      plan_rsvps: {
        Row: { plan_id: string; user_id: string; status: RsvpStatus; created_at: string };
        Insert: { plan_id: string; user_id: string; status: RsvpStatus; created_at?: string };
        Update: Partial<{ status: RsvpStatus }>;
        Relationships: [];
      };
      purchases: { Row: PurchaseRow; Insert: never; Update: never; Relationships: [] };
      roses: { Row: RoseRow; Insert: never; Update: never; Relationships: [] };
      admirer_unlocks: { Row: AdmirerUnlockRow; Insert: never; Update: never; Relationships: [] };
      tips: { Row: TipRow; Insert: never; Update: never; Relationships: [] };
      gifts: { Row: GiftRow; Insert: never; Update: never; Relationships: [] };
      events: {
        Row: EventRow;
        Insert: Omit<EventRow, 'id'|'tickets_sold'|'status'|'created_at'> & { id?: string; tickets_sold?: number; status?: EventStatus; created_at?: string };
        Update: Partial<EventRow>;
        Relationships: [];
      };
      event_tickets: {
        Row: EventTicketRow;
        Insert: never;
        Update: Partial<EventTicketRow>;
        Relationships: [];
      };
      message_reactions: {
        Row: ReactionRow;
        Insert: Omit<ReactionRow, 'created_at'> & { created_at?: string };
        Update: Partial<ReactionRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_deck: {
        Args: {
          p_age_min?: number;
          p_age_max?: number;
          p_max_distance_km?: number | null;
          p_online_only?: boolean;
          p_limit?: number;
        };
        Returns: DeckRpcRow[];
      };
      get_my_matches: {
        Args: Record<string, never>;
        Returns: EnrichedMatchRpcRow[];
      };
      touch_last_seen: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      check_in_venue: {
        Args: { p_venue_id: string; p_lat: number; p_lng: number; p_hours?: number };
        Returns: CheckinResultRpcRow[];
      };
      check_in_by_qr: {
        Args: { p_qr_token: string; p_hours?: number };
        Returns: CheckinResultRpcRow[];
      };
      check_out_venue: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      get_tonight_deck: {
        Args: { p_limit?: number };
        Returns: TonightDeckRpcRow[];
      };
      get_nearby_venues: {
        Args: { p_lat: number; p_lng: number; p_radius_km?: number; p_limit?: number };
        Returns: NearbyVenueRpcRow[];
      };
      get_venue_by_qr: {
        Args: { p_qr_token: string };
        Returns: VenueByQrRpcRow[];
      };
      send_wave: {
        Args: { p_receiver_id: string; p_message?: string };
        Returns: SendWaveRpcRow[];
      };
      get_incoming_waves: {
        Args: Record<string, never>;
        Returns: IncomingWaveRpcRow[];
      };
      mark_waves_read: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      set_mood: {
        Args: { p_mood: Mood | null };
        Returns: undefined;
      };
      register_push_token: {
        Args: { p_token: string };
        Returns: undefined;
      };
      get_admirers: {
        Args: Record<string, never>;
        Returns: AdmirerRpcRow[];
      };
      count_admirers: {
        Args: Record<string, never>;
        Returns: number;
      };
      get_stories_from_matches: {
        Args: Record<string, never>;
        Returns: MatchStoriesRpcRow[];
      };
      create_plan: {
        Args: {
          p_venue_id: string | null; p_title: string; p_when: string;
          p_description?: string; p_max_attendees?: number; p_visibility?: PlanVisibility;
        };
        Returns: string;
      };
      rsvp_plan: {
        Args: { p_plan_id: string; p_status: RsvpStatus };
        Returns: undefined;
      };
      get_plans_at_venue: {
        Args: { p_venue_id: string };
        Returns: PlanRpcRow[];
      };
      get_my_plans: {
        Args: Record<string, never>;
        Returns: MyPlanRpcRow[];
      };
      mark_self_verified: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      record_purchase: {
        Args: { p_sku: string; p_amount_cents: number; p_currency?: string; p_provider?: PurchaseProvider; p_provider_ref?: string | null };
        Returns: string;
      };
      spend_rose: {
        Args: { p_receiver_id: string; p_match_id?: string | null; p_message?: string };
        Returns: string;
      };
      start_spotlight: {
        Args: { p_minutes?: number };
        Returns: string;
      };
      promote_plan: {
        Args: { p_plan_id: string };
        Returns: string;
      };
      peek_venue: {
        Args: { p_venue_id: string; p_limit?: number };
        Returns: PeekVenueRpcRow[];
      };
      unlock_admirer: {
        Args: { p_admirer_id: string };
        Returns: undefined;
      };
      spend_power_hour: {
        Args: Record<string, never>;
        Returns: string;
      };
      recover_match: {
        Args: { p_other_id: string };
        Returns: string;
      };
      start_travel_mode: {
        Args: { p_lat: number; p_lng: number; p_days?: number };
        Returns: string;
      };
      stop_travel_mode: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      start_incognito: {
        Args: { p_days?: number };
        Returns: string;
      };
      stop_incognito: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      send_tip: {
        Args: { p_receiver_id: string; p_amount_cents: number; p_match_id?: string | null; p_message?: string };
        Returns: string;
      };
      gift_subscription: {
        Args: { p_receiver_id: string; p_sku: string; p_amount_cents: number; p_message?: string };
        Returns: string;
      };
      buy_sticker_pack: {
        Args: { p_pack_id: string };
        Returns: undefined;
      };
      buy_chat_theme: {
        Args: { p_theme_id: string };
        Returns: undefined;
      };
      buy_profile_theme: {
        Args: { p_theme_id: string };
        Returns: undefined;
      };
      enable_read_receipts: {
        Args: { p_months?: number };
        Returns: string;
      };
      promote_looking_for: {
        Args: { p_text: string };
        Returns: string;
      };
      create_event: {
        Args: {
          p_venue_id: string | null; p_title: string;
          p_when: string; p_ends: string;
          p_price_cents: number; p_capacity: number;
          p_description?: string; p_cover_photo_url?: string | null;
        };
        Returns: string;
      };
      buy_event_ticket: {
        Args: { p_event_id: string };
        Returns: { ticket_id: string; code: string }[];
      };
      get_upcoming_events: {
        Args: { p_venue_id?: string | null; p_limit?: number };
        Returns: UpcomingEventRpcRow[];
      };
      get_my_tickets: {
        Args: Record<string, never>;
        Returns: MyTicketRpcRow[];
      };
      redeem_referral_code: {
        Args: { p_code: string };
        Returns: undefined;
      };
      get_my_referrals: {
        Args: Record<string, never>;
        Returns: { referrer_id: string; referred_id: string; referred_name: string; granted_at: string; reward_sku: string }[];
      };
    };
    Enums: {
      swipe_action: SwipeAction;
      message_kind: MessageKind;
    };
    CompositeTypes: Record<string, never>;
  };
}
