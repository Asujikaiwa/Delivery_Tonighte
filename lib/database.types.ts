/**
 * Hand-rolled types mirroring supabase/schema.sql.
 *
 * In production, regenerate from the live DB with:
 *   npx supabase gen types typescript --project-id <ref> > lib/database.types.ts
 *
 * Keeping it hand-rolled for now means we don't need supabase-cli to ship.
 */

export type SwipeAction = 'like' | 'pass' | 'super';
export type MessageKind = 'text' | 'photo' | 'icebreaker';
export type Gender = 'm' | 'f' | 'nb' | 'other';
export type ShowMe = 'm' | 'f' | 'all';
export type ReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string;
          age: number;
          city: string;
          bio: string;
          gender: Gender | null;
          show_me: ShowMe;
          location: unknown | null; // PostGIS geography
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
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & {
          id: string;
          name: string;
          age: number;
        };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
      };
      photos: {
        Row: {
          id: string;
          user_id: string;
          storage_path: string;
          public_url: string;
          ordering: number;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['photos']['Row'], 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['photos']['Row']>;
      };
      swipes: {
        Row: {
          id: string;
          swiper_id: string;
          swiped_id: string;
          action: SwipeAction;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['swipes']['Row'], 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['swipes']['Row']>;
      };
      matches: {
        Row: {
          id: string;
          user_a: string;
          user_b: string;
          pair: string;
          super_like: boolean;
          created_at: string;
          last_message_at: string | null;
          last_message_preview: string | null;
        };
        Insert: Omit<Database['public']['Tables']['matches']['Row'], 'id' | 'pair' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['matches']['Row']>;
      };
      messages: {
        Row: {
          id: string;
          match_id: string;
          sender_id: string;
          kind: MessageKind;
          text: string;
          photo_url: string | null;
          sent_at: string;
          read_at: string | null;
        };
        Insert: Omit<Database['public']['Tables']['messages']['Row'], 'id' | 'sent_at'> & {
          id?: string;
          sent_at?: string;
        };
        Update: Partial<Database['public']['Tables']['messages']['Row']>;
      };
      blocks: {
        Row: {
          id: string;
          blocker_id: string;
          blocked_id: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['blocks']['Row'], 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['blocks']['Row']>;
      };
      reports: {
        Row: {
          id: string;
          reporter_id: string;
          reported_id: string;
          reason: string;
          details: string;
          status: ReportStatus;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['reports']['Row'], 'id' | 'status' | 'created_at'> & {
          id?: string;
          status?: ReportStatus;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['reports']['Row']>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      swipe_action: SwipeAction;
      message_kind: MessageKind;
    };
  };
}

// Convenience aliases used across the app
export type ProfileRow  = Database['public']['Tables']['profiles']['Row'];
export type PhotoRow    = Database['public']['Tables']['photos']['Row'];
export type SwipeRow    = Database['public']['Tables']['swipes']['Row'];
export type MatchRow    = Database['public']['Tables']['matches']['Row'];
export type MessageRow  = Database['public']['Tables']['messages']['Row'];
export type BlockRow    = Database['public']['Tables']['blocks']['Row'];
export type ReportRow   = Database['public']['Tables']['reports']['Row'];
