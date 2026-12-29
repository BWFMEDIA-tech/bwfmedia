export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      account_application_events: {
        Row: {
          action: string
          actor_id: string | null
          application_id: string
          created_at: string
          id: string
          internal_note: string | null
          message: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          application_id: string
          created_at?: string
          id?: string
          internal_note?: string | null
          message?: string | null
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          application_id?: string
          created_at?: string
          id?: string
          internal_note?: string | null
          message?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_application_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "account_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      account_applications: {
        Row: {
          account_type: string
          country: string | null
          created_at: string
          date_of_birth: string | null
          details: NonNullable<Json>
          id: string
          legal_first_name: string | null
          legal_last_name: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          state_province: string | null
          status: string
          updated_at: string
          user_id: string
          account_application_missing: string[] | null
        }
        ComputedFields: "account_application_missing"
        Insert: {
          account_type: string
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          details?: NonNullable<Json>
          id?: string
          legal_first_name?: string | null
          legal_last_name?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          state_province?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type?: string
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          details?: NonNullable<Json>
          id?: string
          legal_first_name?: string | null
          legal_last_name?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          state_province?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      account_deletion_receipts: {
        Row: {
          completed_at: string | null
          financial_snapshot: NonNullable<Json>
          requested_at: string
          retain_until: string
          storage_manifest: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          financial_snapshot?: NonNullable<Json>
          requested_at?: string
          retain_until?: string
          storage_manifest?: NonNullable<Json>
          user_id: string
        }
        Update: {
          completed_at?: string | null
          financial_snapshot?: NonNullable<Json>
          requested_at?: string
          retain_until?: string
          storage_manifest?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          category: string
          created_at: string
          id: string
          metadata: Json | null
          summary: string | null
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          category?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          summary?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          category?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          summary?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      arena_events: {
        Row: {
          actor_id: string | null
          battle_id: string | null
          created_at: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          stream_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          battle_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          stream_id?: string | null
        }
        Update: {
          actor_id?: string | null
          battle_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          stream_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arena_events_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_events_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_playback_state: {
        Row: {
          created_at: string
          current_track_id: string | null
          id: string
          is_playing: boolean
          last_sync_at: string
          position_seconds: number
          stream_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_track_id?: string | null
          id?: string
          is_playing?: boolean
          last_sync_at?: string
          position_seconds?: number
          stream_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          current_track_id?: string | null
          id?: string
          is_playing?: boolean
          last_sync_at?: string
          position_seconds?: number
          stream_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arena_playback_state_current_track_id_fkey"
            columns: ["current_track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "arena_playback_state_current_track_id_fkey"
            columns: ["current_track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_playback_state_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: true
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_power_up_activations: {
        Row: {
          activated_at: string
          created_at: string
          credits_spent: number
          expires_at: string
          id: string
          metadata: NonNullable<Json>
          power_up_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          created_at?: string
          credits_spent?: number
          expires_at: string
          id?: string
          metadata?: NonNullable<Json>
          power_up_id: string
          user_id: string
        }
        Update: {
          activated_at?: string
          created_at?: string
          credits_spent?: number
          expires_at?: string
          id?: string
          metadata?: NonNullable<Json>
          power_up_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_power_up_activations_power_up_id_fkey"
            columns: ["power_up_id"]
            isOneToOne: false
            referencedRelation: "arena_power_ups"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_power_ups: {
        Row: {
          accent: string | null
          active: boolean
          cost_credits: number
          created_at: string
          description: string
          duration_minutes: number
          icon: string | null
          id: string
          multiplier: number
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent?: string | null
          active?: boolean
          cost_credits?: number
          created_at?: string
          description: string
          duration_minutes?: number
          icon?: string | null
          id?: string
          multiplier?: number
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          accent?: string | null
          active?: boolean
          cost_credits?: number
          created_at?: string
          description?: string
          duration_minutes?: number
          icon?: string | null
          id?: string
          multiplier?: number
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      artist_certifications: {
        Row: {
          achieved_at: string
          artist_id: string
          created_at: string
          eligible_streams_at_issue: number
          id: string
          issued_by: string | null
          level: string
          note: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achieved_at?: string
          artist_id: string
          created_at?: string
          eligible_streams_at_issue?: number
          id?: string
          issued_by?: string | null
          level: string
          note?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          achieved_at?: string
          artist_id?: string
          created_at?: string
          eligible_streams_at_issue?: number
          id?: string
          issued_by?: string | null
          level?: string
          note?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "artist_certifications_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artist_certifications_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      artist_exclusive_content: {
        Row: {
          artist_id: string
          body: string | null
          content_type: string
          created_at: string
          id: string
          media_url: string | null
          published_at: string | null
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          body?: string | null
          content_type?: string
          created_at?: string
          id?: string
          media_url?: string | null
          published_at?: string | null
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          artist_id?: string
          body?: string | null
          content_type?: string
          created_at?: string
          id?: string
          media_url?: string | null
          published_at?: string | null
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: []
      }
      artist_follows: {
        Row: {
          artist_id: string
          created_at: string
          follower_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          follower_id: string
          id?: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          follower_id?: string
          id?: string
        }
        Relationships: []
      }
      artist_referral_clicks: {
        Row: {
          created_at: string
          host_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          host_id: string
          id?: string
        }
        Update: {
          created_at?: string
          host_id?: string
          id?: string
        }
        Relationships: []
      }
      artist_referral_commissions: {
        Row: {
          artist_id: string
          commission_cents: number
          created_at: string
          host_id: string
          id: string
          invoice_id: string
          percentage: number
          reversed_at: string | null
          reversed_by: string | null
          reversed_reason: string | null
          status: string
          subscription_amount_cents: number
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          commission_cents: number
          created_at?: string
          host_id: string
          id?: string
          invoice_id: string
          percentage: number
          reversed_at?: string | null
          reversed_by?: string | null
          reversed_reason?: string | null
          status?: string
          subscription_amount_cents: number
        }
        Update: {
          artist_id?: string
          commission_cents?: number
          created_at?: string
          host_id?: string
          id?: string
          invoice_id?: string
          percentage?: number
          reversed_at?: string | null
          reversed_by?: string | null
          reversed_reason?: string | null
          status?: string
          subscription_amount_cents?: number
        }
        Relationships: []
      }
      artist_referral_settings: {
        Row: {
          enabled: boolean
          id: boolean
          percentage: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          percentage?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          id?: boolean
          percentage?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      artist_referrals: {
        Row: {
          artist_id: string
          code: string | null
          created_at: string
          host_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          code?: string | null
          created_at?: string
          host_id: string
          id?: string
        }
        Update: {
          artist_id?: string
          code?: string | null
          created_at?: string
          host_id?: string
          id?: string
        }
        Relationships: []
      }
      artist_royalties: {
        Row: {
          artist_id: string
          artist_pool_cents: number
          created_at: string
          id: string
          metadata: NonNullable<Json>
          month: string
          paid_at: string | null
          payout_amount_cents: number
          payout_request_id: string | null
          raw_streams: number
          share_pct: number
          status: string
          updated_at: string
          weighted_streams: number
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          artist_pool_cents?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          month: string
          paid_at?: string | null
          payout_amount_cents?: number
          payout_request_id?: string | null
          raw_streams?: number
          share_pct?: number
          status?: string
          updated_at?: string
          weighted_streams?: number
        }
        Update: {
          artist_id?: string
          artist_pool_cents?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          month?: string
          paid_at?: string | null
          payout_amount_cents?: number
          payout_request_id?: string | null
          raw_streams?: number
          share_pct?: number
          status?: string
          updated_at?: string
          weighted_streams?: number
        }
        Relationships: [
          {
            foreignKeyName: "artist_royalties_payout_request_id_fkey"
            columns: ["payout_request_id"]
            isOneToOne: false
            referencedRelation: "payout_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      artist_vote_rollups: {
        Row: {
          artist_id: string
          bucket: string
          bucket_date: string
          updated_at: string
          votes: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          bucket: string
          bucket_date: string
          updated_at?: string
          votes?: number
          weight?: number
        }
        Update: {
          artist_id?: string
          bucket?: string
          bucket_date?: string
          updated_at?: string
          votes?: number
          weight?: number
        }
        Relationships: []
      }
      artist_vote_totals: {
        Row: {
          artist_id: string
          last_vote_at: string | null
          lifetime_votes: number
          lifetime_weight: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          last_vote_at?: string | null
          lifetime_votes?: number
          lifetime_weight?: number
          updated_at?: string
        }
        Update: {
          artist_id?: string
          last_vote_at?: string | null
          lifetime_votes?: number
          lifetime_weight?: number
          updated_at?: string
        }
        Relationships: []
      }
      assistant_articles: {
        Row: {
          audience: string
          body: string
          confirmed: boolean
          created_at: string
          id: string
          links: NonNullable<Json>
          published: boolean
          slug: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body: string
          confirmed?: boolean
          created_at?: string
          id?: string
          links?: NonNullable<Json>
          published?: boolean
          slug: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string
          body?: string
          confirmed?: boolean
          created_at?: string
          id?: string
          links?: NonNullable<Json>
          published?: boolean
          slug?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      assistant_feedback: {
        Row: {
          created_at: string
          helpful: boolean
          id: string
          question: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          helpful: boolean
          id?: string
          question: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          helpful?: boolean
          id?: string
          question?: string
          user_id?: string | null
        }
        Relationships: []
      }
      assistant_messages: {
        Row: {
          created_at: string
          id: string
          message_id: string
          parts: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          parts: NonNullable<Json>
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          parts?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_unanswered: {
        Row: {
          audience: string
          created_at: string
          id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          id?: string
          question: string
        }
        Update: {
          audience?: string
          created_at?: string
          id?: string
          question?: string
        }
        Relationships: []
      }
      assistant_usage: {
        Row: {
          audience: string
          day: string
          questions: number
        }
        ComputedFields: never
        Insert: {
          audience: string
          day: string
          questions?: number
        }
        Update: {
          audience?: string
          day?: string
          questions?: number
        }
        Relationships: []
      }
      battle_challenges: {
        Row: {
          challenged_id: string
          challenger_id: string
          created_at: string
          genre: string
          id: string
          match_id: string | null
          scheduled_at: string | null
          status: string
          stream_id: string | null
          tournament_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          challenged_id: string
          challenger_id: string
          created_at?: string
          genre: string
          id?: string
          match_id?: string | null
          scheduled_at?: string | null
          status?: string
          stream_id?: string | null
          tournament_id?: string | null
          updated_at?: string
        }
        Update: {
          challenged_id?: string
          challenger_id?: string
          created_at?: string
          genre?: string
          id?: string
          match_id?: string | null
          scheduled_at?: string | null
          status?: string
          stream_id?: string | null
          tournament_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_challenges_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_challenges_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_challenges_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "battle_tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_matches: {
        Row: {
          a_wins: number
          active_side: string | null
          artist_a_id: string
          artist_a_name: string | null
          artist_b_id: string
          artist_b_name: string | null
          b_wins: number
          created_at: string
          current_round: number
          current_round_id: string | null
          ended_at: string | null
          genre: string | null
          genre_agreed_a: boolean
          genre_agreed_b: boolean
          host_id: string
          id: string
          replay_a_votes: number
          replay_b_votes: number
          replay_finalized_at: string | null
          replay_result: string | null
          replay_voting_ends_at: string | null
          round_seconds: number
          started_at: string | null
          status: string
          stream_id: string
          total_rounds: number
          tournament_id: string | null
          updated_at: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          a_wins?: number
          active_side?: string | null
          artist_a_id: string
          artist_a_name?: string | null
          artist_b_id: string
          artist_b_name?: string | null
          b_wins?: number
          created_at?: string
          current_round?: number
          current_round_id?: string | null
          ended_at?: string | null
          genre?: string | null
          genre_agreed_a?: boolean
          genre_agreed_b?: boolean
          host_id: string
          id?: string
          replay_a_votes?: number
          replay_b_votes?: number
          replay_finalized_at?: string | null
          replay_result?: string | null
          replay_voting_ends_at?: string | null
          round_seconds?: number
          started_at?: string | null
          status?: string
          stream_id: string
          total_rounds?: number
          tournament_id?: string | null
          updated_at?: string
          winner_id?: string | null
        }
        Update: {
          a_wins?: number
          active_side?: string | null
          artist_a_id?: string
          artist_a_name?: string | null
          artist_b_id?: string
          artist_b_name?: string | null
          b_wins?: number
          created_at?: string
          current_round?: number
          current_round_id?: string | null
          ended_at?: string | null
          genre?: string | null
          genre_agreed_a?: boolean
          genre_agreed_b?: boolean
          host_id?: string
          id?: string
          replay_a_votes?: number
          replay_b_votes?: number
          replay_finalized_at?: string | null
          replay_result?: string | null
          replay_voting_ends_at?: string | null
          round_seconds?: number
          started_at?: string | null
          status?: string
          stream_id?: string
          total_rounds?: number
          tournament_id?: string | null
          updated_at?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_matches_current_round_id_fkey"
            columns: ["current_round_id"]
            isOneToOne: false
            referencedRelation: "battle_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_matches_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_matches_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "battle_tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_reactions: {
        Row: {
          action: Database["public"]["Enums"]["battle_reaction_action"]
          artist_id: string
          battle_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["battle_reaction_action"]
          artist_id: string
          battle_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["battle_reaction_action"]
          artist_id?: string
          battle_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_reactions_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_replay_votes: {
        Row: {
          choice: string
          created_at: string
          id: string
          match_id: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          choice: string
          created_at?: string
          id?: string
          match_id: string
          voter_id: string
        }
        Update: {
          choice?: string
          created_at?: string
          id?: string
          match_id?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_replay_votes_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_rounds: {
        Row: {
          a_playing_track_id: string | null
          a_track_finished_at: string | null
          a_votes: number
          a_weight: number
          b_playing_track_id: string | null
          b_track_finished_at: string | null
          b_votes: number
          b_weight: number
          created_at: string
          ends_at: string | null
          id: string
          match_id: string
          round_number: number
          started_at: string | null
          status: string
          updated_at: string
          voting_status: string
          winner_choice: string | null
        }
        ComputedFields: never
        Insert: {
          a_playing_track_id?: string | null
          a_track_finished_at?: string | null
          a_votes?: number
          a_weight?: number
          b_playing_track_id?: string | null
          b_track_finished_at?: string | null
          b_votes?: number
          b_weight?: number
          created_at?: string
          ends_at?: string | null
          id?: string
          match_id: string
          round_number: number
          started_at?: string | null
          status?: string
          updated_at?: string
          voting_status?: string
          winner_choice?: string | null
        }
        Update: {
          a_playing_track_id?: string | null
          a_track_finished_at?: string | null
          a_votes?: number
          a_weight?: number
          b_playing_track_id?: string | null
          b_track_finished_at?: string | null
          b_votes?: number
          b_weight?: number
          created_at?: string
          ends_at?: string | null
          id?: string
          match_id?: string
          round_number?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          voting_status?: string
          winner_choice?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_rounds_a_playing_track_id_fkey"
            columns: ["a_playing_track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "battle_rounds_a_playing_track_id_fkey"
            columns: ["a_playing_track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_rounds_b_playing_track_id_fkey"
            columns: ["b_playing_track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "battle_rounds_b_playing_track_id_fkey"
            columns: ["b_playing_track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_rounds_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_scores: {
        Row: {
          artist_id: string
          battle_id: string
          hype_score: number
          id: string
          pass_score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          battle_id: string
          hype_score?: number
          id?: string
          pass_score?: number
          updated_at?: string
        }
        Update: {
          artist_id?: string
          battle_id?: string
          hype_score?: number
          id?: string
          pass_score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_scores_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_tournament_eliminations: {
        Row: {
          artist_id: string
          created_at: string
          match_id: string
          tournament_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          match_id: string
          tournament_id: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          match_id?: string
          tournament_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "battle_tournament_eliminations_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_tournament_eliminations_tournament_id_fkey"
            columns: ["tournament_id"]
            isOneToOne: false
            referencedRelation: "battle_tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_tournaments: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          status?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          status?: string
        }
        Relationships: []
      }
      battle_vote_attempts: {
        Row: {
          created_at: string
          id: string
          ip: string | null
          match_id: string | null
          metadata: NonNullable<Json>
          outcome: string
          reason: string
          user_agent: string | null
          voter_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip?: string | null
          match_id?: string | null
          metadata?: NonNullable<Json>
          outcome: string
          reason: string
          user_agent?: string | null
          voter_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string | null
          match_id?: string | null
          metadata?: NonNullable<Json>
          outcome?: string
          reason?: string
          user_agent?: string | null
          voter_id?: string | null
        }
        Relationships: []
      }
      battle_votes: {
        Row: {
          choice: string
          created_at: string
          id: string
          ip_address: unknown
          match_id: string
          round_id: string
          session_id: string | null
          user_agent: string | null
          voter_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          choice: string
          created_at?: string
          id?: string
          ip_address?: unknown
          match_id: string
          round_id: string
          session_id?: string | null
          user_agent?: string | null
          voter_id: string
          weight?: number
        }
        Update: {
          choice?: string
          created_at?: string
          id?: string
          ip_address?: unknown
          match_id?: string
          round_id?: string
          session_id?: string | null
          user_agent?: string | null
          voter_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "battle_votes_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_votes_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "battle_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      block_bookings: {
        Row: {
          amount_cents: number | null
          amount_paid_cents: number | null
          created_at: string
          email: string
          full_name: string
          id: string
          location: string
          mic_drop_artwork: string | null
          mic_drop_environment: string | null
          mic_drop_event_id: string | null
          mic_drop_song_title: string | null
          mic_drop_track_id: string | null
          notes: string | null
          package_id: string | null
          paid_at: string | null
          phone: string | null
          preferred_date: string
          preferred_time: string
          shoot_type: string
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          amount_paid_cents?: number | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          location: string
          mic_drop_artwork?: string | null
          mic_drop_environment?: string | null
          mic_drop_event_id?: string | null
          mic_drop_song_title?: string | null
          mic_drop_track_id?: string | null
          notes?: string | null
          package_id?: string | null
          paid_at?: string | null
          phone?: string | null
          preferred_date: string
          preferred_time: string
          shoot_type: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          amount_paid_cents?: number | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          location?: string
          mic_drop_artwork?: string | null
          mic_drop_environment?: string | null
          mic_drop_event_id?: string | null
          mic_drop_song_title?: string | null
          mic_drop_track_id?: string | null
          notes?: string | null
          package_id?: string | null
          paid_at?: string | null
          phone?: string | null
          preferred_date?: string
          preferred_time?: string
          shoot_type?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "block_bookings_mic_drop_event_id_fkey"
            columns: ["mic_drop_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "block_bookings_mic_drop_track_id_fkey"
            columns: ["mic_drop_track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "block_bookings_mic_drop_track_id_fkey"
            columns: ["mic_drop_track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_automation_runs: {
        Row: {
          attempts: number
          created_by: string | null
          error: string | null
          estimated_credits: number
          finished_at: string | null
          id: string
          input_tokens: number
          lease_until: string | null
          output_tokens: number
          post_id: string | null
          retryable: boolean
          run_date: string | null
          started_at: string
          status: string
          topic_id: string | null
          trigger: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_by?: string | null
          error?: string | null
          estimated_credits?: number
          finished_at?: string | null
          id?: string
          input_tokens?: number
          lease_until?: string | null
          output_tokens?: number
          post_id?: string | null
          retryable?: boolean
          run_date?: string | null
          started_at?: string
          status?: string
          topic_id?: string | null
          trigger?: string
        }
        Update: {
          attempts?: number
          created_by?: string | null
          error?: string | null
          estimated_credits?: number
          finished_at?: string | null
          id?: string
          input_tokens?: number
          lease_until?: string | null
          output_tokens?: number
          post_id?: string | null
          retryable?: boolean
          run_date?: string | null
          started_at?: string
          status?: string
          topic_id?: string | null
          trigger?: string
        }
        Relationships: []
      }
      blog_automation_secrets: {
        Row: {
          cron_token: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          cron_token?: string
          id?: boolean
        }
        Update: {
          cron_token?: string
          id?: boolean
        }
        Relationships: []
      }
      blog_automation_settings: {
        Row: {
          auto_publish: boolean
          categories: string[]
          enabled: boolean
          id: boolean
          monthly_budget_credits: number
          paused_reason: string | null
          publish_hour: number
          timezone: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          categories?: string[]
          enabled?: boolean
          id?: boolean
          monthly_budget_credits?: number
          paused_reason?: string | null
          publish_hour?: number
          timezone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auto_publish?: boolean
          categories?: string[]
          enabled?: boolean
          id?: boolean
          monthly_budget_credits?: number
          paused_reason?: string | null
          publish_hour?: number
          timezone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          author_id: string | null
          automation_run_id: string | null
          body: string
          category: string
          content_hash: string | null
          cover_url: string | null
          created_at: string
          excerpt: string
          id: string
          keywords: string[]
          meta_description: string | null
          meta_title: string | null
          published: boolean
          published_at: string | null
          qa_report: Json | null
          read_minutes: number
          review_flag: string | null
          review_status: string
          slug: string
          source: string
          sources: NonNullable<Json>
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          automation_run_id?: string | null
          body?: string
          category?: string
          content_hash?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          keywords?: string[]
          meta_description?: string | null
          meta_title?: string | null
          published?: boolean
          published_at?: string | null
          qa_report?: Json | null
          read_minutes?: number
          review_flag?: string | null
          review_status?: string
          slug: string
          source?: string
          sources?: NonNullable<Json>
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          automation_run_id?: string | null
          body?: string
          category?: string
          content_hash?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string
          id?: string
          keywords?: string[]
          meta_description?: string | null
          meta_title?: string | null
          published?: boolean
          published_at?: string | null
          qa_report?: Json | null
          read_minutes?: number
          review_flag?: string | null
          review_status?: string
          slug?: string
          source?: string
          sources?: NonNullable<Json>
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_topic_calendar: {
        Row: {
          created_at: string
          id: string
          pillar: string
          planned_for: string | null
          post_id: string | null
          status: string
          target_keyword: string | null
          topic: string
          topic_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pillar: string
          planned_for?: string | null
          post_id?: string | null
          status?: string
          target_keyword?: string | null
          topic: string
          topic_key: string
        }
        Update: {
          created_at?: string
          id?: string
          pillar?: string
          planned_for?: string | null
          post_id?: string | null
          status?: string
          target_keyword?: string | null
          topic?: string
          topic_key?: string
        }
        Relationships: []
      }
      boost_credit_ledger: {
        Row: {
          balance_after: number
          created_at: string
          delta: number
          id: string
          metadata: NonNullable<Json>
          reason: string
          reference_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          created_at?: string
          delta: number
          id?: string
          metadata?: NonNullable<Json>
          reason: string
          reference_id?: string | null
          user_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          delta?: number
          id?: string
          metadata?: NonNullable<Json>
          reason?: string
          reference_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      boost_credit_packs: {
        Row: {
          active: boolean
          created_at: string
          credits: number
          currency: string
          id: string
          name: string
          price_cents: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          credits: number
          currency?: string
          id: string
          name: string
          price_cents: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          credits?: number
          currency?: string
          id?: string
          name?: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      boost_spends: {
        Row: {
          created_at: string
          credits_cost: number
          expires_at: string
          id: string
          ledger_id: string | null
          track_id: string
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_cost: number
          expires_at?: string
          id?: string
          ledger_id?: string | null
          track_id: string
          user_id: string
          weight: number
        }
        Update: {
          created_at?: string
          credits_cost?: number
          expires_at?: string
          id?: string
          ledger_id?: string | null
          track_id?: string
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "boost_spends_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "boost_credit_ledger"
            referencedColumns: ["id"]
          },
        ]
      }
      boost_spends_access_audit: {
        Row: {
          action: string
          actor_id: string | null
          context: Json | null
          created_at: string
          id: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          context?: Json | null
          created_at?: string
          id?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      broadcast_stage_links: {
        Row: {
          broadcast_id: string
          created_at: string
          role: string
          stage_room_id: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          created_at?: string
          role?: string
          stage_room_id: string
        }
        Update: {
          broadcast_id?: string
          created_at?: string
          role?: string
          stage_room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_stage_links_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_stage_links_stage_room_id_fkey"
            columns: ["stage_room_id"]
            isOneToOne: false
            referencedRelation: "stage_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcasts: {
        Row: {
          created_at: string
          description: string | null
          ended_at: string | null
          featured_content: NonNullable<Json>
          host_id: string
          id: string
          playback_source: NonNullable<Json>
          scheduled_for: string | null
          started_at: string | null
          stream_status: string
          stream_title: string
          updated_at: string
          viewer_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          ended_at?: string | null
          featured_content?: NonNullable<Json>
          host_id: string
          id?: string
          playback_source?: NonNullable<Json>
          scheduled_for?: string | null
          started_at?: string | null
          stream_status?: string
          stream_title?: string
          updated_at?: string
          viewer_count?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          ended_at?: string | null
          featured_content?: NonNullable<Json>
          host_id?: string
          id?: string
          playback_source?: NonNullable<Json>
          scheduled_for?: string | null
          started_at?: string | null
          stream_status?: string
          stream_title?: string
          updated_at?: string
          viewer_count?: number
        }
        Relationships: []
      }
      catalog_imports: {
        Row: {
          artists_detected: number
          completed_at: string | null
          created_at: string
          distributor: string
          duplicates_skipped: number
          error_count: number
          errors: NonNullable<Json>
          file_name: string
          file_size: number
          id: string
          idempotency_key: string
          import_name: string
          isrcs_found: number
          releases_detected: number
          releases_imported: number
          status: string
          tracks_detected: number
          tracks_imported: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artists_detected?: number
          completed_at?: string | null
          created_at?: string
          distributor: string
          duplicates_skipped?: number
          error_count?: number
          errors?: NonNullable<Json>
          file_name: string
          file_size?: number
          id?: string
          idempotency_key: string
          import_name: string
          isrcs_found?: number
          releases_detected?: number
          releases_imported?: number
          status?: string
          tracks_detected?: number
          tracks_imported?: number
          user_id: string
        }
        Update: {
          artists_detected?: number
          completed_at?: string | null
          created_at?: string
          distributor?: string
          duplicates_skipped?: number
          error_count?: number
          errors?: NonNullable<Json>
          file_name?: string
          file_size?: number
          id?: string
          idempotency_key?: string
          import_name?: string
          isrcs_found?: number
          releases_detected?: number
          releases_imported?: number
          status?: string
          tracks_detected?: number
          tracks_imported?: number
          user_id?: string
        }
        Relationships: []
      }
      chat_timeouts: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          issued_by: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          issued_by: string
          stream_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          issued_by?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_timeouts_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_word_filter: {
        Row: {
          added_by: string
          created_at: string
          id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          created_at?: string
          id?: string
          word: string
        }
        Update: {
          added_by?: string
          created_at?: string
          id?: string
          word?: string
        }
        Relationships: []
      }
      connected_apps: {
        Row: {
          account_label: string | null
          connected_at: string
          id: string
          provider: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          connected_at?: string
          id?: string
          provider: string
          user_id: string
        }
        Update: {
          account_label?: string | null
          connected_at?: string
          id?: string
          provider?: string
          user_id?: string
        }
        Relationships: []
      }
      deck_leads: {
        Row: {
          company: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          investment_range: string
          investor_type: string
          website_or_linkedin: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          investment_range: string
          investor_type: string
          website_or_linkedin?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          investment_range?: string
          investor_type?: string
          website_or_linkedin?: string | null
        }
        Relationships: []
      }
      digital_music_earnings: {
        Row: {
          amount_cents: number
          artist_cents: number
          artist_fee_cents: number
          created_at: string
          entry_type: string
          environment: string
          fee_cents: number
          id: string
          platform_cents: number
          purchase_id: string
          seller_user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          artist_cents: number
          artist_fee_cents: number
          created_at?: string
          entry_type: string
          environment: string
          fee_cents: number
          id?: string
          platform_cents: number
          purchase_id: string
          seller_user_id: string
        }
        Update: {
          amount_cents?: number
          artist_cents?: number
          artist_fee_cents?: number
          created_at?: string
          entry_type?: string
          environment?: string
          fee_cents?: number
          id?: string
          platform_cents?: number
          purchase_id?: string
          seller_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "digital_music_earnings_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "digital_music_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      digital_music_purchases: {
        Row: {
          amount_cents: number
          artist_cents: number
          artist_fee_cents: number
          artist_user_id: string
          buyer_user_id: string
          checkout_key: string
          checkout_url: string | null
          created_at: string
          currency: string
          environment: string
          fee_cents: number
          id: string
          paid_at: string | null
          platform_cents: number
          platform_fee_cents: number
          product_id: string
          product_title: string
          product_type: string
          refunded_at: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          tax_cents: number
          total_collected_cents: number | null
          track_ids: string[]
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          artist_cents: number
          artist_fee_cents?: number
          artist_user_id: string
          buyer_user_id: string
          checkout_key: string
          checkout_url?: string | null
          created_at?: string
          currency?: string
          environment: string
          fee_cents?: number
          id?: string
          paid_at?: string | null
          platform_cents: number
          platform_fee_cents?: number
          product_id: string
          product_title: string
          product_type: string
          refunded_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tax_cents?: number
          total_collected_cents?: number | null
          track_ids: string[]
        }
        Update: {
          amount_cents?: number
          artist_cents?: number
          artist_fee_cents?: number
          artist_user_id?: string
          buyer_user_id?: string
          checkout_key?: string
          checkout_url?: string | null
          created_at?: string
          currency?: string
          environment?: string
          fee_cents?: number
          id?: string
          paid_at?: string | null
          platform_cents?: number
          platform_fee_cents?: number
          product_id?: string
          product_title?: string
          product_type?: string
          refunded_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tax_cents?: number
          total_collected_cents?: number | null
          track_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "digital_music_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "pwyw_products"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      distribution_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          destination: string
          id: string
          last_error: string | null
          release_id: string
          status: string
          taken_down_at: string | null
          tracks_published: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          destination: string
          id?: string
          last_error?: string | null
          release_id: string
          status?: string
          taken_down_at?: string | null
          tracks_published?: number
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          destination?: string
          id?: string
          last_error?: string | null
          release_id?: string
          status?: string
          taken_down_at?: string | null
          tracks_published?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "distribution_deliveries_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "distribution_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      distribution_release_tracks: {
        Row: {
          audio_url: string | null
          created_at: string
          duration_secs: number | null
          featured_artists: string[] | null
          id: string
          isrc: string | null
          isrc_assigned_at: string | null
          published_track_id: string | null
          release_id: string
          splits: NonNullable<Json>
          title: string
          track_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          created_at?: string
          duration_secs?: number | null
          featured_artists?: string[] | null
          id?: string
          isrc?: string | null
          isrc_assigned_at?: string | null
          published_track_id?: string | null
          release_id: string
          splits?: NonNullable<Json>
          title: string
          track_number?: number
          updated_at?: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          duration_secs?: number | null
          featured_artists?: string[] | null
          id?: string
          isrc?: string | null
          isrc_assigned_at?: string | null
          published_track_id?: string | null
          release_id?: string
          splits?: NonNullable<Json>
          title?: string
          track_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "distribution_release_tracks_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "distribution_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      distribution_releases: {
        Row: {
          artist_name: string
          artwork_url: string | null
          c_line_holder: string | null
          c_line_year: number | null
          created_at: string
          delivered_at: string | null
          dsp_targets: string[]
          genre: string | null
          id: string
          is_explicit: boolean
          label_name: string | null
          language: string
          p_line_holder: string | null
          p_line_year: number | null
          pro_affiliation: string | null
          producers: string[] | null
          publisher_name: string | null
          release_date: string | null
          release_type: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          rights_confirmed: boolean
          rights_confirmed_at: string | null
          samples_cleared: boolean
          songwriters: string[] | null
          status: string
          submitted_at: string | null
          takedown_reason: string | null
          takedown_requested_at: string | null
          takedown_status: string
          taken_down_at: string | null
          territories: string[]
          territory_mode: string
          title: string
          upc: string | null
          upc_assigned_at: string | null
          updated_at: string
          user_id: string
          writer_credits: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          artist_name: string
          artwork_url?: string | null
          c_line_holder?: string | null
          c_line_year?: number | null
          created_at?: string
          delivered_at?: string | null
          dsp_targets?: string[]
          genre?: string | null
          id?: string
          is_explicit?: boolean
          label_name?: string | null
          language?: string
          p_line_holder?: string | null
          p_line_year?: number | null
          pro_affiliation?: string | null
          producers?: string[] | null
          publisher_name?: string | null
          release_date?: string | null
          release_type?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_confirmed?: boolean
          rights_confirmed_at?: string | null
          samples_cleared?: boolean
          songwriters?: string[] | null
          status?: string
          submitted_at?: string | null
          takedown_reason?: string | null
          takedown_requested_at?: string | null
          takedown_status?: string
          taken_down_at?: string | null
          territories?: string[]
          territory_mode?: string
          title: string
          upc?: string | null
          upc_assigned_at?: string | null
          updated_at?: string
          user_id: string
          writer_credits?: NonNullable<Json>
        }
        Update: {
          artist_name?: string
          artwork_url?: string | null
          c_line_holder?: string | null
          c_line_year?: number | null
          created_at?: string
          delivered_at?: string | null
          dsp_targets?: string[]
          genre?: string | null
          id?: string
          is_explicit?: boolean
          label_name?: string | null
          language?: string
          p_line_holder?: string | null
          p_line_year?: number | null
          pro_affiliation?: string | null
          producers?: string[] | null
          publisher_name?: string | null
          release_date?: string | null
          release_type?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_confirmed?: boolean
          rights_confirmed_at?: string | null
          samples_cleared?: boolean
          songwriters?: string[] | null
          status?: string
          submitted_at?: string | null
          takedown_reason?: string | null
          takedown_requested_at?: string | null
          takedown_status?: string
          taken_down_at?: string | null
          territories?: string[]
          territory_mode?: string
          title?: string
          upc?: string | null
          upc_assigned_at?: string | null
          updated_at?: string
          user_id?: string
          writer_credits?: NonNullable<Json>
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      events: {
        Row: {
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          event_type: string
          id: string
          label_id: string | null
          link_url: string | null
          location: string | null
          mic_drop_booking_enabled: boolean
          mic_drop_timezone: string
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          label_id?: string | null
          link_url?: string | null
          location?: string | null
          mic_drop_booking_enabled?: boolean
          mic_drop_timezone?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          label_id?: string | null
          link_url?: string | null
          location?: string | null
          mic_drop_booking_enabled?: boolean
          mic_drop_timezone?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_artist_events: {
        Row: {
          action: string
          actor_id: string | null
          artist_name: string | null
          created_at: string
          founding_id: string
          id: string
          membership_number: number | null
          note: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          artist_name?: string | null
          created_at?: string
          founding_id: string
          id?: string
          membership_number?: number | null
          note?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          artist_name?: string | null
          created_at?: string
          founding_id?: string
          id?: string
          membership_number?: number | null
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "founding_artist_events_founding_id_fkey"
            columns: ["founding_id"]
            isOneToOne: false
            referencedRelation: "founding_artists"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_artists: {
        Row: {
          applied_at: string
          artist_id: string | null
          artist_name: string
          bio: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          genre: string | null
          id: string
          link: string | null
          member_type: string
          membership_number: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          artist_id?: string | null
          artist_name: string
          bio?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          genre?: string | null
          id?: string
          link?: string | null
          member_type?: string
          membership_number?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          applied_at?: string
          artist_id?: string | null
          artist_name?: string
          bio?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          genre?: string | null
          id?: string
          link?: string | null
          member_type?: string
          membership_number?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "founding_artists_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "founding_artists_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      freestyle_battles: {
        Row: {
          artist_a_id: string
          artist_b_id: string
          ended_at: string | null
          ends_at: string
          host_id: string
          id: string
          started_at: string
          status: string
          stream_id: string
          votes_a: number
          votes_b: number
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          artist_a_id: string
          artist_b_id: string
          ended_at?: string | null
          ends_at: string
          host_id: string
          id?: string
          started_at?: string
          status?: string
          stream_id: string
          votes_a?: number
          votes_b?: number
          winner_id?: string | null
        }
        Update: {
          artist_a_id?: string
          artist_b_id?: string
          ended_at?: string | null
          ends_at?: string
          host_id?: string
          id?: string
          started_at?: string
          status?: string
          stream_id?: string
          votes_a?: number
          votes_b?: number
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "freestyle_battles_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      freestyle_challenges: {
        Row: {
          artist_a_id: string
          artist_b_id: string
          battle_id: string | null
          created_at: string
          id: string
          scheduled_at: string | null
          slot_number: number | null
          status: string
          stream_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_a_id: string
          artist_b_id: string
          battle_id?: string | null
          created_at?: string
          id?: string
          scheduled_at?: string | null
          slot_number?: number | null
          status?: string
          stream_id?: string | null
          updated_at?: string
        }
        Update: {
          artist_a_id?: string
          artist_b_id?: string
          battle_id?: string | null
          created_at?: string
          id?: string
          scheduled_at?: string | null
          slot_number?: number | null
          status?: string
          stream_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "freestyle_challenges_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "freestyle_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "freestyle_challenges_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      freestyle_votes: {
        Row: {
          battle_id: string
          choice: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          choice: string
          created_at?: string
          user_id: string
        }
        Update: {
          battle_id?: string
          choice?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "freestyle_votes_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "freestyle_battles"
            referencedColumns: ["id"]
          },
        ]
      }
      hook_secrets: {
        Row: {
          created_at: string
          name: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          name?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      host_profiles: {
        Row: {
          created_at: string
          custom_percentage: number | null
          status: string
          tier_id: string
          updated_at: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_percentage?: number | null
          status?: string
          tier_id: string
          updated_at?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          custom_percentage?: number | null
          status?: string
          tier_id?: string
          updated_at?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "host_profiles_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "host_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      host_referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      host_referral_commissions: {
        Row: {
          commission_cents: number
          created_at: string
          host_id: string
          id: string
          invoice_id: string
          percentage: number
          referred_user_id: string
          status: string
          subscription_amount_cents: number
        }
        ComputedFields: never
        Insert: {
          commission_cents: number
          created_at?: string
          host_id: string
          id?: string
          invoice_id: string
          percentage: number
          referred_user_id: string
          status?: string
          subscription_amount_cents: number
        }
        Update: {
          commission_cents?: number
          created_at?: string
          host_id?: string
          id?: string
          invoice_id?: string
          percentage?: number
          referred_user_id?: string
          status?: string
          subscription_amount_cents?: number
        }
        Relationships: []
      }
      host_referrals: {
        Row: {
          created_at: string
          host_id: string
          id: string
          referred_user_id: string
          source: string
          stream_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          host_id: string
          id?: string
          referred_user_id: string
          source?: string
          stream_id?: string | null
        }
        Update: {
          created_at?: string
          host_id?: string
          id?: string
          referred_user_id?: string
          source?: string
          stream_id?: string | null
        }
        Relationships: []
      }
      host_tier_history: {
        Row: {
          changed_by: string | null
          created_at: string
          host_id: string
          id: string
          new_percentage: number
          new_tier: string
          previous_percentage: number | null
          previous_tier: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          host_id: string
          id?: string
          new_percentage: number
          new_tier: string
          previous_percentage?: number | null
          previous_tier?: string | null
          reason: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          host_id?: string
          id?: string
          new_percentage?: number
          new_tier?: string
          previous_percentage?: number | null
          previous_tier?: string | null
          reason?: string
        }
        Relationships: []
      }
      host_tiers: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          is_custom: boolean
          minimum_engagement: number
          minimum_revenue_cents: number
          minimum_rooms: number
          name: string
          percentage: number
          rank: number
          referral_percentage: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          is_custom?: boolean
          minimum_engagement?: number
          minimum_revenue_cents?: number
          minimum_rooms?: number
          name: string
          percentage: number
          rank?: number
          referral_percentage?: number
          slug: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          is_custom?: boolean
          minimum_engagement?: number
          minimum_revenue_cents?: number
          minimum_rooms?: number
          name?: string
          percentage?: number
          rank?: number
          referral_percentage?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      invite_codes: {
        Row: {
          allowed_role: string
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          max_uses: number | null
          stream_id: string | null
          uses: number
        }
        ComputedFields: never
        Insert: {
          allowed_role?: string
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          max_uses?: number | null
          stream_id?: string | null
          uses?: number
        }
        Update: {
          allowed_role?: string
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          max_uses?: number | null
          stream_id?: string | null
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "invite_codes_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      label_artists: {
        Row: {
          artist_id: string
          created_at: string
          id: string
          invited_by: string | null
          label_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          label_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          label_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_artists_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
        ]
      }
      label_contracts: {
        Row: {
          artist_id: string | null
          artist_signed_at: string | null
          created_at: string
          created_by: string
          effective_date: string | null
          expiry_date: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          kind: string
          label_id: string
          label_signed_at: string | null
          notes: string | null
          renewal_date: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_id?: string | null
          artist_signed_at?: string | null
          created_at?: string
          created_by: string
          effective_date?: string | null
          expiry_date?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          kind?: string
          label_id: string
          label_signed_at?: string | null
          notes?: string | null
          renewal_date?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          artist_id?: string | null
          artist_signed_at?: string | null
          created_at?: string
          created_by?: string
          effective_date?: string | null
          expiry_date?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          kind?: string
          label_id?: string
          label_signed_at?: string | null
          notes?: string | null
          renewal_date?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_contracts_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
        ]
      }
      label_invites: {
        Row: {
          accepted_by: string | null
          code: string
          created_at: string
          created_by: string
          email: string | null
          expires_at: string
          id: string
          kind: string
          label_id: string
          role: Database["public"]["Enums"]["label_role"]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_by?: string | null
          code: string
          created_at?: string
          created_by: string
          email?: string | null
          expires_at?: string
          id?: string
          kind?: string
          label_id: string
          role?: Database["public"]["Enums"]["label_role"]
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_by?: string | null
          code?: string
          created_at?: string
          created_by?: string
          email?: string | null
          expires_at?: string
          id?: string
          kind?: string
          label_id?: string
          role?: Database["public"]["Enums"]["label_role"]
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_invites_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
        ]
      }
      label_members: {
        Row: {
          created_at: string
          id: string
          label_id: string
          role: Database["public"]["Enums"]["label_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label_id: string
          role?: Database["public"]["Enums"]["label_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label_id?: string
          role?: Database["public"]["Enums"]["label_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_members_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
        ]
      }
      labels: {
        Row: {
          bio: string | null
          created_at: string
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          slug: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          slug?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          slug?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          consent_method: string
          document_slug: string
          document_title: string
          document_version: number
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          consent_method: string
          document_slug: string
          document_title: string
          document_version: number
          id?: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          consent_method?: string
          document_slug?: string
          document_title?: string
          document_version?: number
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_acceptances_document_slug_fkey"
            columns: ["document_slug"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["slug"]
          },
        ]
      }
      legal_document_versions: {
        Row: {
          body: string
          change_note: string
          created_at: string
          created_by: string | null
          document_slug: string
          effective_date: string | null
          id: string
          published_at: string | null
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          body?: string
          change_note?: string
          created_at?: string
          created_by?: string | null
          document_slug: string
          effective_date?: string | null
          id?: string
          published_at?: string | null
          title: string
          version: number
        }
        Update: {
          body?: string
          change_note?: string
          created_at?: string
          created_by?: string | null
          document_slug?: string
          effective_date?: string | null
          id?: string
          published_at?: string | null
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "legal_document_versions_document_slug_fkey"
            columns: ["document_slug"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["slug"]
          },
        ]
      }
      legal_documents: {
        Row: {
          category: string
          created_at: string
          external_path: string | null
          published_version: number | null
          requires_acceptance: boolean
          review_notes: string
          slug: string
          sort_order: number
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          external_path?: string | null
          published_version?: number | null
          requires_acceptance?: boolean
          review_notes?: string
          slug: string
          sort_order?: number
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          external_path?: string | null
          published_version?: number | null
          requires_acceptance?: boolean
          review_notes?: string
          slug?: string
          sort_order?: number
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      listener_challenge_progress: {
        Row: {
          challenge_id: string
          completed_at: string | null
          created_at: string
          progress: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          completed_at?: string | null
          created_at?: string
          progress?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          completed_at?: string | null
          created_at?: string
          progress?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listener_challenge_progress_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "listener_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      listener_challenges: {
        Row: {
          active: boolean
          created_at: string
          description: string
          id: string
          metric: string
          reward_points: number
          slug: string
          sort_order: number
          target: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description: string
          id?: string
          metric: string
          reward_points?: number
          slug: string
          sort_order?: number
          target?: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          metric?: string
          reward_points?: number
          slug?: string
          sort_order?: number
          target?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      live_setlist_items: {
        Row: {
          audio_url: string | null
          cover_url: string | null
          created_at: string
          id: string
          position: number
          started_at: string | null
          status: string
          stream_id: string
          title: string
          track_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          cover_url?: string | null
          created_at?: string
          id?: string
          position?: number
          started_at?: string | null
          status?: string
          stream_id: string
          title: string
          track_id?: string | null
        }
        Update: {
          audio_url?: string | null
          cover_url?: string | null
          created_at?: string
          id?: string
          position?: number
          started_at?: string | null
          status?: string
          stream_id?: string
          title?: string
          track_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_setlist_items_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      live_submissions: {
        Row: {
          amount_cents: number
          artist_name: string
          audio_file_type: string | null
          audio_uploaded_at: string | null
          created_at: string
          email: string
          id: string
          message: string | null
          paid_at: string | null
          photo_url: string | null
          queue_status: string
          song_link: string
          song_title: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          tier: string
          uploaded_audio_url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          artist_name: string
          audio_file_type?: string | null
          audio_uploaded_at?: string | null
          created_at?: string
          email: string
          id?: string
          message?: string | null
          paid_at?: string | null
          photo_url?: string | null
          queue_status?: string
          song_link: string
          song_title?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tier: string
          uploaded_audio_url?: string | null
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          artist_name?: string
          audio_file_type?: string | null
          audio_uploaded_at?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          paid_at?: string | null
          photo_url?: string | null
          queue_status?: string
          song_link?: string
          song_title?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tier?: string
          uploaded_audio_url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      matchmaking_pool: {
        Row: {
          enqueued_at: string
          genre: string | null
          id: string
          matched_battle_id: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
          xp_snapshot: number
        }
        ComputedFields: never
        Insert: {
          enqueued_at?: string
          genre?: string | null
          id?: string
          matched_battle_id?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id: string
          xp_snapshot?: number
        }
        Update: {
          enqueued_at?: string
          genre?: string | null
          id?: string
          matched_battle_id?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
          xp_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "matchmaking_pool_matched_battle_id_fkey"
            columns: ["matched_battle_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_commissions: {
        Row: {
          artist_tier: string
          commission_cents: number
          commission_rate: number
          created_at: string
          currency: string | null
          id: string
          order_number: string | null
          order_total_cents: number
          shopify_order_id: number
          status: string
          store_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_tier?: string
          commission_cents: number
          commission_rate: number
          created_at?: string
          currency?: string | null
          id?: string
          order_number?: string | null
          order_total_cents: number
          shopify_order_id: number
          status?: string
          store_id?: string | null
          user_id: string
        }
        Update: {
          artist_tier?: string
          commission_cents?: number
          commission_rate?: number
          created_at?: string
          currency?: string | null
          id?: string
          order_number?: string | null
          order_total_cents?: number
          shopify_order_id?: number
          status?: string
          store_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      merch_products: {
        Row: {
          created_at: string
          currency: string | null
          description: string | null
          handle: string | null
          id: string
          image_url: string | null
          is_featured: boolean
          is_published: boolean
          max_price_cents: number | null
          min_price_cents: number | null
          product_type: string | null
          shopify_product_id: number
          status: string | null
          store_id: string
          tags: string[] | null
          title: string
          total_inventory: number | null
          updated_at: string
          user_id: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string | null
          description?: string | null
          handle?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          is_published?: boolean
          max_price_cents?: number | null
          min_price_cents?: number | null
          product_type?: string | null
          shopify_product_id: number
          status?: string | null
          store_id: string
          tags?: string[] | null
          title: string
          total_inventory?: number | null
          updated_at?: string
          user_id: string
          vendor?: string | null
        }
        Update: {
          created_at?: string
          currency?: string | null
          description?: string | null
          handle?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          is_published?: boolean
          max_price_cents?: number | null
          min_price_cents?: number | null
          product_type?: string | null
          shopify_product_id?: number
          status?: string | null
          store_id?: string
          tags?: string[] | null
          title?: string
          total_inventory?: number | null
          updated_at?: string
          user_id?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "merch_products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "shopify_stores"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_variants: {
        Row: {
          available: boolean
          compare_at_price_cents: number | null
          created_at: string
          id: string
          image_url: string | null
          inventory_quantity: number | null
          option1: string | null
          option2: string | null
          option3: string | null
          price_cents: number
          product_id: string
          shopify_variant_id: number
          sku: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          compare_at_price_cents?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          inventory_quantity?: number | null
          option1?: string | null
          option2?: string | null
          option3?: string | null
          price_cents: number
          product_id: string
          shopify_variant_id: number
          sku?: string | null
          title?: string | null
        }
        Update: {
          available?: boolean
          compare_at_price_cents?: number | null
          created_at?: string
          id?: string
          image_url?: string | null
          inventory_quantity?: number | null
          option1?: string | null
          option2?: string | null
          option3?: string | null
          price_cents?: number
          product_id?: string
          shopify_variant_id?: number
          sku?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "merch_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_products"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_reports: {
        Row: {
          category: string
          created_at: string
          details: string
          evidence: string
          id: string
          reporter_id: string
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_id: string
          target_type: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          details?: string
          evidence?: string
          id?: string
          reporter_id?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_id: string
          target_type: string
          target_user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          details?: string
          evidence?: string
          id?: string
          reporter_id?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      native_push_deliveries: {
        Row: {
          created_at: string
          device_id: string
          finished_at: string | null
          notification_id: string
          response_code: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          finished_at?: string | null
          notification_id: string
          response_code?: number | null
          status?: string
        }
        Update: {
          created_at?: string
          device_id?: string
          finished_at?: string | null
          notification_id?: string
          response_code?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "native_push_deliveries_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "native_push_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "native_push_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      native_push_devices: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      nfc_pages: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          status: string
          tabs: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          id?: string
          name: string
          status?: string
          tabs?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          status?: string
          tabs?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nfc_tag_order_events: {
        Row: {
          actor_id: string | null
          created_at: string
          field: string
          from_value: string | null
          id: string
          order_id: string
          to_value: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          field: string
          from_value?: string | null
          id?: string
          order_id: string
          to_value?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          field?: string
          from_value?: string | null
          id?: string
          order_id?: string
          to_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nfc_tag_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "nfc_tag_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      nfc_tag_orders: {
        Row: {
          amount_total_cents: number | null
          buyer_user_id: string
          carrier: string | null
          created_at: string
          currency: string
          customer_email: string | null
          delivered_at: string | null
          environment: string
          fulfillment_status: string
          id: string
          order_number: string
          page_id: string | null
          paid_at: string | null
          product_name: string
          quantity: number
          refunded_at: string | null
          shipped_at: string | null
          shipping_address: Json | null
          shipping_cents: number
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          tag_product_id: string | null
          tracking_number: string | null
          unit_price_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_total_cents?: number | null
          buyer_user_id: string
          carrier?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          delivered_at?: string | null
          environment?: string
          fulfillment_status?: string
          id?: string
          order_number?: string
          page_id?: string | null
          paid_at?: string | null
          product_name: string
          quantity: number
          refunded_at?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tag_product_id?: string | null
          tracking_number?: string | null
          unit_price_cents: number
          updated_at?: string
        }
        Update: {
          amount_total_cents?: number | null
          buyer_user_id?: string
          carrier?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          delivered_at?: string | null
          environment?: string
          fulfillment_status?: string
          id?: string
          order_number?: string
          page_id?: string | null
          paid_at?: string | null
          product_name?: string
          quantity?: number
          refunded_at?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tag_product_id?: string | null
          tracking_number?: string | null
          unit_price_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfc_tag_orders_tag_product_id_fkey"
            columns: ["tag_product_id"]
            isOneToOne: false
            referencedRelation: "nfc_tag_products"
            referencedColumns: ["id"]
          },
        ]
      }
      nfc_tag_products: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          description: string | null
          id: string
          min_quantity: number
          name: string
          price_cents: number
          shipping_cents: number
          tag_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          min_quantity?: number
          name: string
          price_cents: number
          shipping_cents?: number
          tag_type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          min_quantity?: number
          name?: string
          price_cents?: number
          shipping_cents?: number
          tag_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          battle_alerts: boolean
          email: boolean
          follower_alerts: boolean
          in_app: boolean
          live_alerts: boolean
          message_alerts: boolean
          music_alerts: boolean
          push: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_alerts?: boolean
          email?: boolean
          follower_alerts?: boolean
          in_app?: boolean
          live_alerts?: boolean
          message_alerts?: boolean
          music_alerts?: boolean
          push?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          battle_alerts?: boolean
          email?: boolean
          follower_alerts?: boolean
          in_app?: boolean
          live_alerts?: boolean
          message_alerts?: boolean
          music_alerts?: boolean
          push?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_push_deliveries: {
        Row: {
          created_at: string
          finished_at: string | null
          notification_id: string
          response_code: number | null
          status: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finished_at?: string | null
          notification_id: string
          response_code?: number | null
          status?: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          notification_id?: string
          response_code?: number | null
          status?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_push_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_push_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "web_push_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_push_jobs: {
        Row: {
          created_at: string
          id: string
          notification_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notification_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          notification_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_push_jobs_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: true
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          id: string
          link: string | null
          media_type: string | null
          media_url: string | null
          read_at: string | null
          source_event: string | null
          stream_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          media_type?: string | null
          media_url?: string | null
          read_at?: string | null
          source_event?: string | null
          stream_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          media_type?: string | null
          media_url?: string | null
          read_at?: string | null
          source_event?: string | null
          stream_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_accounts: {
        Row: {
          auto_payout_enabled: boolean
          charges_enabled: boolean
          country: string | null
          created_at: string
          default_currency: string
          details_submitted: boolean
          environment: string
          id: string
          minimum_payout_cents: number
          payouts_enabled: boolean
          requirements: NonNullable<Json>
          stripe_account_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_payout_enabled?: boolean
          charges_enabled?: boolean
          country?: string | null
          created_at?: string
          default_currency?: string
          details_submitted?: boolean
          environment?: string
          id?: string
          minimum_payout_cents?: number
          payouts_enabled?: boolean
          requirements?: NonNullable<Json>
          stripe_account_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_payout_enabled?: boolean
          charges_enabled?: boolean
          country?: string | null
          created_at?: string
          default_currency?: string
          details_submitted?: boolean
          environment?: string
          id?: string
          minimum_payout_cents?: number
          payouts_enabled?: boolean
          requirements?: NonNullable<Json>
          stripe_account_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payout_requests: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          environment: string
          failure_reason: string | null
          id: string
          metadata: NonNullable<Json>
          payout_account_id: string | null
          processed_at: string | null
          requested_at: string
          status: string
          stripe_destination_id: string | null
          stripe_transfer_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          environment?: string
          failure_reason?: string | null
          id?: string
          metadata?: NonNullable<Json>
          payout_account_id?: string | null
          processed_at?: string | null
          requested_at?: string
          status?: string
          stripe_destination_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          environment?: string
          failure_reason?: string | null
          id?: string
          metadata?: NonNullable<Json>
          payout_account_id?: string | null
          processed_at?: string | null
          requested_at?: string
          status?: string
          stripe_destination_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payout_requests_payout_account_id_fkey"
            columns: ["payout_account_id"]
            isOneToOne: false
            referencedRelation: "payout_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      play_arena_submissions: {
        Row: {
          arena_id: string
          artist_id: string
          completed_at: string | null
          context: NonNullable<Json>
          created_at: string
          id: string
          play_track_id: string | null
          priority: string
          song_id: string
          started_at: string | null
          status: string
          submitted_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arena_id: string
          artist_id: string
          completed_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          play_track_id?: string | null
          priority?: string
          song_id: string
          started_at?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          arena_id?: string
          artist_id?: string
          completed_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          play_track_id?: string | null
          priority?: string
          song_id?: string
          started_at?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_arena_submissions_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_arena_submissions_play_track_id_fkey"
            columns: ["play_track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "play_arena_submissions_play_track_id_fkey"
            columns: ["play_track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      play_boost_credits: {
        Row: {
          credits: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          credits?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          credits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      play_memberships: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      play_sessions: {
        Row: {
          created_at: string
          current_track_id: string | null
          ended_at: string | null
          id: string
          started_at: string
          status: string
          stream_id: string
          updated_at: string
          winner_track_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_track_id?: string | null
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
          stream_id: string
          updated_at?: string
          winner_track_id?: string | null
        }
        Update: {
          created_at?: string
          current_track_id?: string | null
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
          stream_id?: string
          updated_at?: string
          winner_track_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "play_sessions_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: true
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      play_tracks: {
        Row: {
          artist_name: string
          artist_user_id: string | null
          audio_url: string | null
          battle_match_id: string | null
          battle_side: string | null
          boost_weight: number
          boosted: boolean
          cover_url: string | null
          created_at: string
          dislike_count: number
          duration_seconds: number | null
          id: string
          like_count: number
          play_count: number
          position: number
          rank_score: number
          rank_updated_at: string
          score: number
          source_track_id: string | null
          status: string
          stream_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_name: string
          artist_user_id?: string | null
          audio_url?: string | null
          battle_match_id?: string | null
          battle_side?: string | null
          boost_weight?: number
          boosted?: boolean
          cover_url?: string | null
          created_at?: string
          dislike_count?: number
          duration_seconds?: number | null
          id?: string
          like_count?: number
          play_count?: number
          position?: number
          rank_score?: number
          rank_updated_at?: string
          score?: number
          source_track_id?: string | null
          status?: string
          stream_id: string
          title: string
          updated_at?: string
        }
        Update: {
          artist_name?: string
          artist_user_id?: string | null
          audio_url?: string | null
          battle_match_id?: string | null
          battle_side?: string | null
          boost_weight?: number
          boosted?: boolean
          cover_url?: string | null
          created_at?: string
          dislike_count?: number
          duration_seconds?: number | null
          id?: string
          like_count?: number
          play_count?: number
          position?: number
          rank_score?: number
          rank_updated_at?: string
          score?: number
          source_track_id?: string | null
          status?: string
          stream_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_tracks_battle_match_id_fkey"
            columns: ["battle_match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_tracks_source_track_id_fkey"
            columns: ["source_track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "play_tracks_source_track_id_fkey"
            columns: ["source_track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_tracks_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      play_votes: {
        Row: {
          created_at: string
          id: string
          track_id: string
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          track_id: string
          updated_at?: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          track_id?: string
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "play_votes_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "play_votes_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      playlist_follows: {
        Row: {
          created_at: string
          playlist_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          playlist_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          playlist_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_follows_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      playlist_tracks: {
        Row: {
          created_at: string
          id: string
          playlist_id: string
          position: number
          track_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          playlist_id: string
          position?: number
          track_id: string
        }
        Update: {
          created_at?: string
          id?: string
          playlist_id?: string
          position?: number
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playlist_tracks_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "playlist_tracks_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      podcast_state: {
        Row: {
          audio_idx: number
          cursor: number
          id: number
          pinned_id: string | null
          playing: boolean
          session_live: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_idx?: number
          cursor?: number
          id?: number
          pinned_id?: string | null
          playing?: boolean
          session_live?: boolean
          updated_at?: string
        }
        Update: {
          audio_idx?: number
          cursor?: number
          id?: number
          pinned_id?: string | null
          playing?: boolean
          session_live?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          brand_avatar_url: string | null
          brand_name: string | null
          created_at: string
          display_name: string | null
          featured_track_id: string | null
          featured_video_id: string | null
          genre: string | null
          genres: string[] | null
          id: string
          member_since: string | null
          public_id: string
          show_tips: boolean
          stage_name: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          brand_avatar_url?: string | null
          brand_name?: string | null
          created_at?: string
          display_name?: string | null
          featured_track_id?: string | null
          featured_video_id?: string | null
          genre?: string | null
          genres?: string[] | null
          id: string
          member_since?: string | null
          public_id?: string
          show_tips?: boolean
          stage_name?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          brand_avatar_url?: string | null
          brand_name?: string | null
          created_at?: string
          display_name?: string | null
          featured_track_id?: string | null
          featured_video_id?: string | null
          genre?: string | null
          genres?: string[] | null
          id?: string
          member_since?: string | null
          public_id?: string
          show_tips?: boolean
          stage_name?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      pwyw_product_tracks: {
        Row: {
          position: number
          product_id: string
          track_id: string
        }
        ComputedFields: never
        Insert: {
          position: number
          product_id: string
          track_id: string
        }
        Update: {
          position?: number
          product_id?: string
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pwyw_product_tracks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "pwyw_products"
            referencedColumns: ["id"]
          },
        ]
      }
      pwyw_products: {
        Row: {
          artist_user_id: string
          artwork_url: string | null
          created_at: string
          description: string
          id: string
          max_price_cents: number
          min_price_cents: number
          product_type: string
          pwyw_enabled: boolean
          release_id: string | null
          status: string
          suggested_prices_cents: number[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_user_id: string
          artwork_url?: string | null
          created_at?: string
          description?: string
          id?: string
          max_price_cents?: number
          min_price_cents?: number
          product_type: string
          pwyw_enabled?: boolean
          release_id?: string | null
          status?: string
          suggested_prices_cents?: number[]
          title: string
          updated_at?: string
        }
        Update: {
          artist_user_id?: string
          artwork_url?: string | null
          created_at?: string
          description?: string
          id?: string
          max_price_cents?: number
          min_price_cents?: number
          product_type?: string
          pwyw_enabled?: boolean
          release_id?: string | null
          status?: string
          suggested_prices_cents?: number[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      r2_media_uploads: {
        Row: {
          bucket: string
          content_type: string
          created_at: string
          expected_size: number
          expires_at: string
          id: string
          object_path: string
          owner_id: string
          r2_bucket: string
          reference: string
          state: string
          verified_at: string | null
          verified_etag: string | null
          verified_size: number | null
        }
        ComputedFields: never
        Insert: {
          bucket: string
          content_type: string
          created_at?: string
          expected_size: number
          expires_at: string
          id?: string
          object_path: string
          owner_id: string
          r2_bucket: string
          reference: string
          state?: string
          verified_at?: string | null
          verified_etag?: string | null
          verified_size?: number | null
        }
        Update: {
          bucket?: string
          content_type?: string
          created_at?: string
          expected_size?: number
          expires_at?: string
          id?: string
          object_path?: string
          owner_id?: string
          r2_bucket?: string
          reference?: string
          state?: string
          verified_at?: string | null
          verified_etag?: string | null
          verified_size?: number | null
        }
        Relationships: []
      }
      raise_hand_requests: {
        Row: {
          created_at: string
          id: string
          status: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: string
          stream_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "raise_hand_requests_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_hits: {
        Row: {
          action: string
          bucket_key: string
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          bucket_key: string
          created_at?: string
          id?: number
        }
        Update: {
          action?: string
          bucket_key?: string
          created_at?: string
          id?: number
        }
        Relationships: []
      }
      request_idempotency: {
        Row: {
          action: string
          created_at: string
          id: number
          idempotency_key: string
          response: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: number
          idempotency_key: string
          response?: Json | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: number
          idempotency_key?: string
          response?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      revenue_ledger: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          metadata: NonNullable<Json>
          month: string
          processed: boolean
          source_id: string
          source_type: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          metadata?: NonNullable<Json>
          month: string
          processed?: boolean
          source_id: string
          source_type: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          metadata?: NonNullable<Json>
          month?: string
          processed?: boolean
          source_id?: string
          source_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      revenue_pool_entries: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          metadata: NonNullable<Json>
          month: string
          reference_id: string | null
          reference_type: string | null
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          month: string
          reference_id?: string | null
          reference_type?: string | null
          source: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          month?: string
          reference_id?: string | null
          reference_type?: string | null
          source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      revenue_pools: {
        Row: {
          ads_revenue_cents: number
          artist_pool_cents: number
          artist_revenue_cents: number
          computed_at: string
          created_at: string
          id: string
          incentive_pool_cents: number
          listener_revenue_cents: number
          month: string
          platform_pool_cents: number
          tips_revenue_cents: number
          total_revenue_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ads_revenue_cents?: number
          artist_pool_cents?: number
          artist_revenue_cents?: number
          computed_at?: string
          created_at?: string
          id?: string
          incentive_pool_cents?: number
          listener_revenue_cents?: number
          month: string
          platform_pool_cents?: number
          tips_revenue_cents?: number
          total_revenue_cents?: number
          updated_at?: string
        }
        Update: {
          ads_revenue_cents?: number
          artist_pool_cents?: number
          artist_revenue_cents?: number
          computed_at?: string
          created_at?: string
          id?: string
          incentive_pool_cents?: number
          listener_revenue_cents?: number
          month?: string
          platform_pool_cents?: number
          tips_revenue_cents?: number
          total_revenue_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      rights_activity: {
        Row: {
          created_at: string
          id: string
          kind: string
          summary: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          summary: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          summary?: string
          user_id?: string
        }
        Relationships: []
      }
      rights_disputes: {
        Row: {
          created_at: string
          description: string
          id: string
          organization: string | null
          song_rights_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          organization?: string | null
          song_rights_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          organization?: string | null
          song_rights_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rights_disputes_song_rights_id_fkey"
            columns: ["song_rights_id"]
            isOneToOne: false
            referencedRelation: "song_rights"
            referencedColumns: ["id"]
          },
        ]
      }
      rights_registrations: {
        Row: {
          admin_note: string | null
          applied_at: string | null
          checklist: NonNullable<Json>
          created_at: string
          id: string
          member_id: string | null
          notes: string | null
          organization: string
          reference: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          applied_at?: string | null
          checklist?: NonNullable<Json>
          created_at?: string
          id?: string
          member_id?: string | null
          notes?: string | null
          organization: string
          reference?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          applied_at?: string | null
          checklist?: NonNullable<Json>
          created_at?: string
          id?: string
          member_id?: string | null
          notes?: string | null
          organization?: string
          reference?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      room_host_earnings: {
        Row: {
          calculated_at: string
          eligible_pool_cents: number
          host_amount_cents: number
          host_id: string
          host_percentage: number
          id: string
          paid_at: string | null
          reversed_reason: string | null
          status: string
          stream_id: string
          tier_slug: string
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          eligible_pool_cents: number
          host_amount_cents: number
          host_id: string
          host_percentage: number
          id?: string
          paid_at?: string | null
          reversed_reason?: string | null
          status?: string
          stream_id: string
          tier_slug: string
        }
        Update: {
          calculated_at?: string
          eligible_pool_cents?: number
          host_amount_cents?: number
          host_id?: string
          host_percentage?: number
          id?: string
          paid_at?: string | null
          reversed_reason?: string | null
          status?: string
          stream_id?: string
          tier_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_host_earnings_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: true
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      royalty_catalog_scans: {
        Row: {
          coverage: NonNullable<Json>
          created_at: string
          findings_count: number
          id: string
          total_tracks_scanned: number
          track_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coverage?: NonNullable<Json>
          created_at?: string
          findings_count: number
          id?: string
          total_tracks_scanned: number
          track_id?: string | null
          user_id: string
        }
        Update: {
          coverage?: NonNullable<Json>
          created_at?: string
          findings_count?: number
          id?: string
          total_tracks_scanned?: number
          track_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "royalty_catalog_scans_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "royalty_catalog_scans_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      royalty_scan_findings: {
        Row: {
          artist_name: string
          created_at: string
          evidence: string
          id: string
          issue_type: string
          match_confidence: number | null
          organization: string
          recommended_action: string
          resolved: boolean
          resolved_at: string | null
          scan_id: string
          song_title: string
          source: string
          track_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_name: string
          created_at?: string
          evidence: string
          id?: string
          issue_type: string
          match_confidence?: number | null
          organization: string
          recommended_action: string
          resolved?: boolean
          resolved_at?: string | null
          scan_id: string
          song_title: string
          source?: string
          track_id?: string | null
          user_id: string
        }
        Update: {
          artist_name?: string
          created_at?: string
          evidence?: string
          id?: string
          issue_type?: string
          match_confidence?: number | null
          organization?: string
          recommended_action?: string
          resolved?: boolean
          resolved_at?: string | null
          scan_id?: string
          song_title?: string
          source?: string
          track_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "royalty_scan_findings_scan_id_user_id_fkey"
            columns: ["scan_id", "user_id"]
            isOneToOne: false
            referencedRelation: "royalty_catalog_scans"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "royalty_scan_findings_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "royalty_scan_findings_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      royalty_statements: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          organization: string
          period: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          organization: string
          period: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          organization?: string
          period?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_releases: {
        Row: {
          created_at: string
          release_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          release_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          release_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_releases_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "distribution_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_tracks: {
        Row: {
          created_at: string
          track_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          track_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          track_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_tracks_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "saved_tracks_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      shopify_store_credentials: {
        Row: {
          access_token: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          store_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopify_store_credentials_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "shopify_stores"
            referencedColumns: ["id"]
          },
        ]
      }
      shopify_stores: {
        Row: {
          connected_at: string
          created_at: string
          currency: string | null
          id: string
          last_synced_at: string | null
          scope: string | null
          shop_domain: string
          shop_email: string | null
          shop_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string
          created_at?: string
          currency?: string | null
          id?: string
          last_synced_at?: string | null
          scope?: string | null
          shop_domain: string
          shop_email?: string | null
          shop_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          created_at?: string
          currency?: string | null
          id?: string
          last_synced_at?: string | null
          scope?: string | null
          shop_domain?: string
          shop_email?: string | null
          shop_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      signed_audio_access_log: {
        Row: {
          created_at: string
          id: string
          ip: string | null
          metadata: NonNullable<Json>
          outcome: string
          reason: string
          storage_path: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip?: string | null
          metadata?: NonNullable<Json>
          outcome: string
          reason: string
          storage_path?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string | null
          metadata?: NonNullable<Json>
          outcome?: string
          reason?: string
          storage_path?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      site_nav_items: {
        Row: {
          created_at: string
          icon: string
          id: string
          label: string
          position: number
          slot: string
          to_path: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          label: string
          position?: number
          slot: string
          to_path: string
          visible?: boolean
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          label?: string
          position?: number
          slot?: string
          to_path?: string
          visible?: boolean
        }
        Relationships: []
      }
      song_rights: {
        Row: {
          created_at: string
          id: string
          isrc: string | null
          iswc: string | null
          publisher: string | null
          registration_refs: NonNullable<Json>
          status: string
          track_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          isrc?: string | null
          iswc?: string | null
          publisher?: string | null
          registration_refs?: NonNullable<Json>
          status?: string
          track_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          isrc?: string | null
          iswc?: string | null
          publisher?: string | null
          registration_refs?: NonNullable<Json>
          status?: string
          track_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_rights_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: true
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "song_rights_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: true
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      song_rights_splits: {
        Row: {
          created_at: string
          id: string
          ipi: string | null
          name: string
          role: string
          share_pct: number
          song_rights_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ipi?: string | null
          name: string
          role?: string
          share_pct: number
          song_rights_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ipi?: string | null
          name?: string
          role?: string
          share_pct?: number
          song_rights_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_rights_splits_song_rights_id_fkey"
            columns: ["song_rights_id"]
            isOneToOne: false
            referencedRelation: "song_rights"
            referencedColumns: ["id"]
          },
        ]
      }
      song_upload_usage: {
        Row: {
          audio_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_key: string
          user_id: string
        }
        Update: {
          audio_key?: string
          user_id?: string
        }
        Relationships: []
      }
      stage_participants: {
        Row: {
          allow_camera: boolean
          connection_status: string
          id: string
          invite_code: string | null
          invite_counted: boolean
          joined_at: string
          last_seen_at: string
          muted_until: string | null
          stage_role: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_camera?: boolean
          connection_status?: string
          id?: string
          invite_code?: string | null
          invite_counted?: boolean
          joined_at?: string
          last_seen_at?: string
          muted_until?: string | null
          stage_role?: string
          stream_id: string
          user_id: string
        }
        Update: {
          allow_camera?: boolean
          connection_status?: string
          id?: string
          invite_code?: string | null
          invite_counted?: boolean
          joined_at?: string
          last_seen_at?: string
          muted_until?: string | null
          stage_role?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_participants_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_rooms: {
        Row: {
          audience_count: number
          created_at: string
          description: string | null
          ended_at: string | null
          host_id: string
          id: string
          livekit_room: string
          stage_state: NonNullable<Json>
          started_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_count?: number
          created_at?: string
          description?: string | null
          ended_at?: string | null
          host_id: string
          id?: string
          livekit_room: string
          stage_state?: NonNullable<Json>
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          audience_count?: number
          created_at?: string
          description?: string | null
          ended_at?: string | null
          host_id?: string
          id?: string
          livekit_room?: string
          stage_state?: NonNullable<Json>
          started_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_earnings_ledger: {
        Row: {
          artist_bps: number
          artist_cents: number
          cost_cents: number
          created_at: string
          entry_type: string
          environment: string
          fee_cents: number
          id: string
          order_id: string
          platform_cents: number
          reason: string | null
          revenue_cents: number
          seller_user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_bps: number
          artist_cents: number
          cost_cents: number
          created_at?: string
          entry_type: string
          environment: string
          fee_cents: number
          id?: string
          order_id: string
          platform_cents: number
          reason?: string | null
          revenue_cents: number
          seller_user_id: string
        }
        Update: {
          artist_bps?: number
          artist_cents?: number
          cost_cents?: number
          created_at?: string
          entry_type?: string
          environment?: string
          fee_cents?: number
          id?: string
          order_id?: string
          platform_cents?: number
          reason?: string | null
          revenue_cents?: number
          seller_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_earnings_ledger_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "store_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      store_nfc_links: {
        Row: {
          code: string
          created_at: string
          destination_path: string
          destination_type: string
          id: string
          last_scanned_at: string | null
          product_id: string
          programmed_confirmed_at: string | null
          scan_count: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          destination_path?: string
          destination_type?: string
          id?: string
          last_scanned_at?: string | null
          product_id: string
          programmed_confirmed_at?: string | null
          scan_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          destination_path?: string
          destination_type?: string
          id?: string
          last_scanned_at?: string | null
          product_id?: string
          programmed_confirmed_at?: string | null
          scan_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_nfc_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_order_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          details: Json | null
          event: string
          id: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          details?: Json | null
          event: string
          id?: string
          order_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          details?: Json | null
          event?: string
          id?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "store_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      store_orders: {
        Row: {
          amount_total_cents: number | null
          buyer_email: string | null
          buyer_user_id: string | null
          carrier: string | null
          created_at: string
          currency: string
          delivered_at: string | null
          environment: string
          fee_cents: number | null
          fulfillment_status: string
          id: string
          paid_at: string | null
          product_id: string | null
          product_title: string
          quantity: number
          refunded_at: string | null
          seller_user_id: string
          shipped_at: string | null
          shipping_address: Json | null
          shipping_cents: number
          shipping_region: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          tracking_number: string | null
          unit_cost_cents: number | null
          unit_price_cents: number
          updated_at: string
          variant_id: string | null
          variant_label: string | null
        }
        ComputedFields: never
        Insert: {
          amount_total_cents?: number | null
          buyer_email?: string | null
          buyer_user_id?: string | null
          carrier?: string | null
          created_at?: string
          currency?: string
          delivered_at?: string | null
          environment?: string
          fee_cents?: number | null
          fulfillment_status?: string
          id?: string
          paid_at?: string | null
          product_id?: string | null
          product_title: string
          quantity?: number
          refunded_at?: string | null
          seller_user_id: string
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cents?: number
          shipping_region?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tracking_number?: string | null
          unit_cost_cents?: number | null
          unit_price_cents: number
          updated_at?: string
          variant_id?: string | null
          variant_label?: string | null
        }
        Update: {
          amount_total_cents?: number | null
          buyer_email?: string | null
          buyer_user_id?: string | null
          carrier?: string | null
          created_at?: string
          currency?: string
          delivered_at?: string | null
          environment?: string
          fee_cents?: number | null
          fulfillment_status?: string
          id?: string
          paid_at?: string | null
          product_id?: string | null
          product_title?: string
          quantity?: number
          refunded_at?: string | null
          seller_user_id?: string
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cents?: number
          shipping_region?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          tracking_number?: string | null
          unit_cost_cents?: number | null
          unit_price_cents?: number
          updated_at?: string
          variant_id?: string | null
          variant_label?: string | null
        }
        Relationships: []
      }
      store_product_variants: {
        Row: {
          active: boolean
          cost_cents: number | null
          created_at: string
          id: string
          inventory: number
          label: string
          options: NonNullable<Json>
          price_cents: number
          product_id: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cost_cents?: number | null
          created_at?: string
          id?: string
          inventory?: number
          label: string
          options?: NonNullable<Json>
          price_cents: number
          product_id: string
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          cost_cents?: number | null
          created_at?: string
          id?: string
          inventory?: number
          label?: string
          options?: NonNullable<Json>
          price_cents?: number
          product_id?: string
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_products: {
        Row: {
          cost_cents: number | null
          created_at: string
          currency: string
          description: string | null
          id: string
          image_urls: string[]
          inventory: number
          is_featured: boolean
          made_to_order: boolean
          min_quantity: number
          price_cents: number
          product_type: string
          release_id: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          shipping_info: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_cents?: number | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_urls?: string[]
          inventory?: number
          is_featured?: boolean
          made_to_order?: boolean
          min_quantity?: number
          price_cents?: number
          product_type?: string
          release_id?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shipping_info?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cost_cents?: number | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_urls?: string[]
          inventory?: number
          is_featured?: boolean
          made_to_order?: boolean
          min_quantity?: number
          price_cents?: number
          product_type?: string
          release_id?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shipping_info?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_products_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "distribution_releases"
            referencedColumns: ["id"]
          },
        ]
      }
      store_revenue_settings: {
        Row: {
          artist_bps: number
          id: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          artist_bps?: number
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          artist_bps?: number
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      store_shipping_rules: {
        Row: {
          active: boolean
          additional_item_cents: number
          category: string
          first_item_cents: number
          id: string
          region: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          additional_item_cents?: number
          category: string
          first_item_cents: number
          id?: string
          region: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          additional_item_cents?: number
          category?: string
          first_item_cents?: number
          id?: string
          region?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      stream_anomaly_flags: {
        Row: {
          anomaly_score: number
          artist_id: string | null
          bot_score: number
          created_at: string
          id: string
          metadata: NonNullable<Json>
          reasons: string[]
          stream_event_id: string | null
          track_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anomaly_score?: number
          artist_id?: string | null
          bot_score?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reasons?: string[]
          stream_event_id?: string | null
          track_id?: string | null
          user_id?: string | null
        }
        Update: {
          anomaly_score?: number
          artist_id?: string | null
          bot_score?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reasons?: string[]
          stream_event_id?: string | null
          track_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stream_anomaly_flags_stream_event_id_fkey"
            columns: ["stream_event_id"]
            isOneToOne: false
            referencedRelation: "stream_events"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_destinations: {
        Row: {
          created_at: string
          egress_id: string | null
          ended_at: string | null
          error_message: string | null
          id: string
          platform: string
          started_at: string | null
          status: string
          stream_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          egress_id?: string | null
          ended_at?: string | null
          error_message?: string | null
          id?: string
          platform: string
          started_at?: string | null
          status?: string
          stream_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          egress_id?: string | null
          ended_at?: string | null
          error_message?: string | null
          id?: string
          platform?: string
          started_at?: string | null
          status?: string
          stream_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_destinations_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_events: {
        Row: {
          anomaly_reasons: string[]
          anomaly_score: number
          artist_id: string | null
          bot_score: number
          client_session_id: string | null
          created_at: string
          duration_played_seconds: number
          engagement_score: number
          full_listen: boolean
          id: string
          is_suspicious: boolean
          liked: boolean
          metadata: NonNullable<Json>
          saved: boolean
          shared: boolean
          stream_environment: string
          track_id: string
          user_id: string | null
          user_multiplier: number
          user_tier: string
          valid_stream: boolean
          weighted_value: number
        }
        ComputedFields: never
        Insert: {
          anomaly_reasons?: string[]
          anomaly_score?: number
          artist_id?: string | null
          bot_score?: number
          client_session_id?: string | null
          created_at?: string
          duration_played_seconds?: number
          engagement_score?: number
          full_listen?: boolean
          id?: string
          is_suspicious?: boolean
          liked?: boolean
          metadata?: NonNullable<Json>
          saved?: boolean
          shared?: boolean
          stream_environment?: string
          track_id: string
          user_id?: string | null
          user_multiplier?: number
          user_tier?: string
          valid_stream?: boolean
          weighted_value?: number
        }
        Update: {
          anomaly_reasons?: string[]
          anomaly_score?: number
          artist_id?: string | null
          bot_score?: number
          client_session_id?: string | null
          created_at?: string
          duration_played_seconds?: number
          engagement_score?: number
          full_listen?: boolean
          id?: string
          is_suspicious?: boolean
          liked?: boolean
          metadata?: NonNullable<Json>
          saved?: boolean
          shared?: boolean
          stream_environment?: string
          track_id?: string
          user_id?: string | null
          user_multiplier?: number
          user_tier?: string
          valid_stream?: boolean
          weighted_value?: number
        }
        Relationships: []
      }
      stream_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          stream_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_messages_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_moderators: {
        Row: {
          added_by: string
          created_at: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by: string
          created_at?: string
          stream_id: string
          user_id: string
        }
        Update: {
          added_by?: string
          created_at?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_moderators_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_platform_connections: {
        Row: {
          account_label: string | null
          broadcast_id: string | null
          broadcast_title: string | null
          connected_at: string
          external_account_id: string | null
          id: string
          platform: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          broadcast_id?: string | null
          broadcast_title?: string | null
          connected_at?: string
          external_account_id?: string | null
          id?: string
          platform: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_label?: string | null
          broadcast_id?: string | null
          broadcast_title?: string | null
          connected_at?: string
          external_account_id?: string | null
          id?: string
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stream_platform_credentials: {
        Row: {
          access_token: string | null
          connection_id: string
          expires_at: string | null
          refresh_token: string | null
          rtmp_key: string | null
          rtmp_url: string | null
          scope: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          connection_id: string
          expires_at?: string | null
          refresh_token?: string | null
          rtmp_key?: string | null
          rtmp_url?: string | null
          scope?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          connection_id?: string
          expires_at?: string | null
          refresh_token?: string | null
          rtmp_key?: string | null
          rtmp_url?: string | null
          scope?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_platform_credentials_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "stream_platform_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_queue: {
        Row: {
          created_at: string
          genre: string | null
          id: string
          position: number
          status: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          genre?: string | null
          id?: string
          position?: number
          status?: string
          stream_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          genre?: string | null
          id?: string
          position?: number
          status?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_queue_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_recordings: {
        Row: {
          created_at: string
          duration_seconds: number | null
          host_id: string
          id: string
          public_url: string | null
          size_bytes: number | null
          status: string
          storage_path: string
          stream_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          host_id: string
          id?: string
          public_url?: string | null
          size_bytes?: number | null
          status?: string
          storage_path: string
          stream_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          host_id?: string
          id?: string
          public_url?: string | null
          size_bytes?: number | null
          status?: string
          storage_path?: string
          stream_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_recordings_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_studio_access_log: {
        Row: {
          action: string | null
          created_at: string
          id: string
          metadata: Json | null
          reason: string
          route: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          reason: string
          route?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string
          route?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      streams: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          ended_at: string | null
          host_id: string
          host_transfer_mode: string
          id: string
          mode: string
          room_name: string
          spotlight_cohost_user_id: string | null
          spotlight_guest_user_id: string | null
          spotlight_host_user_id: string | null
          spotlight_user_id: string | null
          stage_locked: boolean
          started_at: string | null
          status: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          viewer_count: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          host_id: string
          host_transfer_mode?: string
          id?: string
          mode?: string
          room_name: string
          spotlight_cohost_user_id?: string | null
          spotlight_guest_user_id?: string | null
          spotlight_host_user_id?: string | null
          spotlight_user_id?: string | null
          stage_locked?: boolean
          started_at?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          viewer_count?: number
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          host_id?: string
          host_transfer_mode?: string
          id?: string
          mode?: string
          room_name?: string
          spotlight_cohost_user_id?: string | null
          spotlight_guest_user_id?: string | null
          spotlight_host_user_id?: string | null
          spotlight_user_id?: string | null
          stage_locked?: boolean
          started_at?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          viewer_count?: number
        }
        Relationships: []
      }
      studio_bookings: {
        Row: {
          amount_cents: number | null
          amount_paid_cents: number | null
          created_at: string
          crew_size: string
          duration: string
          email: string
          full_name: string
          id: string
          notes: string | null
          package_id: string | null
          paid_at: string | null
          phone: string | null
          preferred_date: string
          preferred_time: string
          session_type: string
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          amount_paid_cents?: number | null
          created_at?: string
          crew_size: string
          duration: string
          email: string
          full_name: string
          id?: string
          notes?: string | null
          package_id?: string | null
          paid_at?: string | null
          phone?: string | null
          preferred_date: string
          preferred_time: string
          session_type: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          amount_paid_cents?: number | null
          created_at?: string
          crew_size?: string
          duration?: string
          email?: string
          full_name?: string
          id?: string
          notes?: string | null
          package_id?: string | null
          paid_at?: string | null
          phone?: string | null
          preferred_date?: string
          preferred_time?: string
          session_type?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      submission_payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          environment: string
          failure_reason: string | null
          id: string
          metadata: NonNullable<Json>
          paid_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          submission_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          environment?: string
          failure_reason?: string | null
          id?: string
          metadata?: NonNullable<Json>
          paid_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          submission_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          environment?: string
          failure_reason?: string | null
          id?: string
          metadata?: NonNullable<Json>
          paid_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          submission_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          billing_interval: string | null
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          plan_type: string | null
          price_cents: number | null
          price_id: string
          product_id: string
          renewal_date: string | null
          role: string | null
          start_date: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          trial_end: string | null
          trial_reminder_sent_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          plan_type?: string | null
          price_cents?: number | null
          price_id: string
          product_id: string
          renewal_date?: string | null
          role?: string | null
          start_date?: string | null
          status?: string
          stripe_customer_id: string
          stripe_subscription_id: string
          trial_end?: string | null
          trial_reminder_sent_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          plan_type?: string | null
          price_cents?: number | null
          price_id?: string
          product_id?: string
          renewal_date?: string | null
          role?: string | null
          start_date?: string | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          trial_end?: string | null
          trial_reminder_sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tips: {
        Row: {
          amount_cents: number
          artist_id: string | null
          created_at: string
          display_name: string | null
          id: string
          kind: string
          message: string | null
          paid_at: string | null
          status: string
          stream_id: string | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          artist_id?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          kind?: string
          message?: string | null
          paid_at?: string | null
          status?: string
          stream_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          artist_id?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          kind?: string
          message?: string | null
          paid_at?: string | null
          status?: string
          stream_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tips_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      track_likes: {
        Row: {
          created_at: string
          track_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          track_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          track_id?: string
          user_id?: string
        }
        Relationships: []
      }
      track_reactions: {
        Row: {
          created_at: string
          reaction: string
          track_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reaction: string
          track_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          reaction?: string
          track_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_reactions_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "track_reactions_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_accounts: {
        Row: {
          app_settings: NonNullable<Json>
          created_at: string
          email: string | null
          interests: string[] | null
          location: string | null
          notification_preferences: NonNullable<Json>
          stripe_connect_account_id: string | null
          stripe_customer_id: string | null
          subscription_plan: string | null
          subscription_status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_settings?: NonNullable<Json>
          created_at?: string
          email?: string | null
          interests?: string[] | null
          location?: string | null
          notification_preferences?: NonNullable<Json>
          stripe_connect_account_id?: string | null
          stripe_customer_id?: string | null
          subscription_plan?: string | null
          subscription_status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_settings?: NonNullable<Json>
          created_at?: string
          email?: string | null
          interests?: string[] | null
          location?: string | null
          notification_preferences?: NonNullable<Json>
          stripe_connect_account_id?: string | null
          stripe_customer_id?: string | null
          subscription_plan?: string | null
          subscription_status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_bans: {
        Row: {
          banned_by: string
          created_at: string
          expires_at: string | null
          id: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by: string
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id?: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      user_presence: {
        Row: {
          last_seen_at: string
          online: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          online?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          online?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          accent_color: string
          audio_quality: string
          autoplay: boolean
          crossfade_seconds: number
          email_marketing: boolean
          email_product: boolean
          language: string
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          audio_quality?: string
          autoplay?: boolean
          crossfade_seconds?: number
          email_marketing?: boolean
          email_product?: boolean
          language?: string
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accent_color?: string
          audio_quality?: string
          autoplay?: boolean
          crossfade_seconds?: number
          email_marketing?: boolean
          email_product?: boolean
          language?: string
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_social_links: {
        Row: {
          created_at: string
          enabled: boolean
          handle: string | null
          id: string
          provider: string
          sort_order: number
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          handle?: string | null
          id?: string
          provider: string
          sort_order?: number
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          handle?: string | null
          id?: string
          provider?: string
          sort_order?: number
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      video_comment_reactions: {
        Row: {
          comment_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          reaction: string
          user_id: string
        }
        Update: {
          comment_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      video_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          parent_id: string | null
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comments_parent_id_video_id_fkey"
            columns: ["parent_id", "video_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id", "video_id"]
          },
          {
            foreignKeyName: "video_comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_reactions: {
        Row: {
          created_at: string
          reaction: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reaction: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          reaction?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_reactions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_saves: {
        Row: {
          created_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_saves_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_upload_usage: {
        Row: {
          month_start: string
          upload_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          month_start: string
          upload_count?: number
          user_id: string
        }
        Update: {
          month_start?: string
          upload_count?: number
          user_id?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          artist: string | null
          category: string
          created_at: string
          description: string | null
          external_url: string | null
          genre: string | null
          id: string
          is_published: boolean
          project_notes: string | null
          rejection_reason: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          rights_confirmed_at: string | null
          storage_path: string
          thumbnail_path: string | null
          title: string
          track_id: string | null
          user_id: string
          video_type: string | null
        }
        ComputedFields: never
        Insert: {
          artist?: string | null
          category?: string
          created_at?: string
          description?: string | null
          external_url?: string | null
          genre?: string | null
          id?: string
          is_published?: boolean
          project_notes?: string | null
          rejection_reason?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_confirmed_at?: string | null
          storage_path: string
          thumbnail_path?: string | null
          title: string
          track_id?: string | null
          user_id: string
          video_type?: string | null
        }
        Update: {
          artist?: string | null
          category?: string
          created_at?: string
          description?: string | null
          external_url?: string | null
          genre?: string | null
          id?: string
          is_published?: boolean
          project_notes?: string | null
          rejection_reason?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_confirmed_at?: string | null
          storage_path?: string
          thumbnail_path?: string | null
          title?: string
          track_id?: string | null
          user_id?: string
          video_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_track_boost_totals"
            referencedColumns: ["track_id"]
          },
          {
            foreignKeyName: "videos_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "play_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          source?: string | null
        }
        Relationships: []
      }
      web_push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          enabled: boolean
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          enabled?: boolean
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          enabled?: boolean
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      xp_ledger: {
        Row: {
          balance_after: number
          created_at: string
          delta: number
          id: string
          metadata: NonNullable<Json>
          reason: string
          reference_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          created_at?: string
          delta: number
          id?: string
          metadata?: NonNullable<Json>
          reason: string
          reference_id?: string | null
          user_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          delta?: number
          id?: string
          metadata?: NonNullable<Json>
          reason?: string
          reference_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      arena_leaderboard: {
        Row: {
          avatar_url: string | null
          losses: number | null
          name: string | null
          public_id: string | null
          rank: number | null
          total_battles: number | null
          total_stream_seconds: number | null
          total_votes: number | null
          user_id: string | null
          username: string | null
          win_rate: number | null
          wins: number | null
          xp: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      live_queue_public: {
        Row: {
          artist_name: string | null
          audio_file_type: string | null
          audio_uploaded_at: string | null
          created_at: string | null
          id: string | null
          paid_at: string | null
          photo_url: string | null
          queue_status: string | null
          song_link: string | null
          song_title: string | null
          tier: string | null
          uploaded_audio_url: string | null
        }
        ComputedFields: never
        Insert: {
          artist_name?: string | null
          audio_file_type?: string | null
          audio_uploaded_at?: string | null
          created_at?: string | null
          id?: string | null
          paid_at?: string | null
          photo_url?: string | null
          queue_status?: string | null
          song_link?: string | null
          song_title?: string | null
          tier?: string | null
          uploaded_audio_url?: string | null
        }
        Update: {
          artist_name?: string | null
          audio_file_type?: string | null
          audio_uploaded_at?: string | null
          created_at?: string | null
          id?: string | null
          paid_at?: string | null
          photo_url?: string | null
          queue_status?: string | null
          song_link?: string | null
          song_title?: string | null
          tier?: string | null
          uploaded_audio_url?: string | null
        }
        Relationships: []
      }
      play_track_boost_totals: {
        Row: {
          recent_weight: number | null
          stream_id: string | null
          total_weight: number | null
          track_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "play_tracks_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          brand_avatar_url: string | null
          brand_name: string | null
          created_at: string | null
          display_name: string | null
          featured_track_id: string | null
          featured_video_id: string | null
          genre: string | null
          genres: string[] | null
          id: string | null
          member_since: string | null
          public_id: string | null
          stage_name: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          brand_avatar_url?: string | null
          brand_name?: string | null
          created_at?: string | null
          display_name?: string | null
          featured_track_id?: string | null
          featured_video_id?: string | null
          genre?: string | null
          genres?: string[] | null
          id?: string | null
          member_since?: string | null
          public_id?: string | null
          stage_name?: string | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          brand_avatar_url?: string | null
          brand_name?: string | null
          created_at?: string | null
          display_name?: string | null
          featured_track_id?: string | null
          featured_video_id?: string | null
          genre?: string | null
          genres?: string[] | null
          id?: string | null
          member_since?: string | null
          public_id?: string | null
          stage_name?: string | null
          username?: string | null
        }
        Relationships: []
      }
      tips_public: {
        Row: {
          amount_cents: number | null
          created_at: string | null
          display_name: string | null
          id: string | null
          message: string | null
          stream_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          message?: string | null
          stream_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          message?: string | null
          stream_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tips_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_label_invite: { Args: { _code: string }; Returns: Json }
      accept_legal_document: {
        Args: { _method?: string; _slug: string }
        Returns: number
      }
      account_application_details: { Args: { _a: Json }; Returns: Json }
      account_application_missing: {
        Args: {
          _app: Omit<
            Database["public"]["Tables"]["account_applications"]["Row"],
            Database["public"]["Tables"]["account_applications"]["ComputedFields"]
          >
        }
        Returns: string[]
      }
      activate_power_up: {
        Args: { _slug: string }
        Returns: {
          activation_id: string
          expires_at: string
          new_balance: number
        }[]
      }
      admin_add_founding_artist:
        | {
            Args: { _artist_id: string; _note?: string; _number?: number }
            Returns: number
          }
        | {
            Args: {
              _artist_id: string
              _member_type: string
              _note: string
              _number: number
            }
            Returns: number
          }
      admin_get_legal_document: { Args: { _slug: string }; Returns: Json }
      admin_list_legal_documents: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_publish_legal_document: { Args: { _slug: string }; Returns: number }
      admin_save_legal_draft: {
        Args: {
          _body: string
          _category: string
          _change_note: string
          _effective_date: string
          _requires_acceptance: boolean
          _review_notes: string
          _slug: string
          _summary: string
          _title: string
        }
        Returns: number
      }
      admin_takedown_release: {
        Args: { _reason?: string; _release_id: string }
        Returns: Json
      }
      admin_unpublish_legal_document: {
        Args: { _slug: string }
        Returns: undefined
      }
      agree_battle_genre: { Args: { _match_id: string }; Returns: boolean }
      apply_founding_artist:
        | {
            Args: {
              _artist_name: string
              _bio: string
              _genre: string
              _link: string
            }
            Returns: string
          }
        | {
            Args: {
              _artist_name: string
              _bio: string
              _genre: string
              _link: string
              _member_type: string
            }
            Returns: string
          }
      approve_release_takedown: { Args: { _release_id: string }; Returns: Json }
      assign_host_tier: {
        Args: {
          _custom_percentage: number
          _host_id: string
          _reason: string
          _tier_slug: string
        }
        Returns: Json
      }
      assign_release_identifiers: {
        Args: { _release_id: string }
        Returns: Json
      }
      award_xp: {
        Args: {
          _delta: number
          _metadata?: Json
          _reason: string
          _reference_id?: string
          _user_id: string
        }
        Returns: number
      }
      battle_challenge_mark_agreed: {
        Args: { _match_id: string }
        Returns: undefined
      }
      battle_tournament_filled: { Args: { tid: string }; Returns: number }
      battle_vote_target_artist: {
        Args: { _choice: string; _match_id: string }
        Returns: string
      }
      billing_customer_link_allowed: {
        Args: { _customer: string; _environment: string }
        Returns: boolean
      }
      boost_spends_access_check: {
        Args: { _row_user_id: string }
        Returns: boolean
      }
      calculate_artist_royalties: {
        Args: { _month?: string }
        Returns: {
          artists_paid: number
          total_payout_cents: number
        }[]
      }
      calculate_monthly_revenue_pool: {
        Args: { _month?: string }
        Returns: {
          ads_revenue_cents: number
          artist_pool_cents: number
          artist_revenue_cents: number
          computed_at: string
          created_at: string
          id: string
          incentive_pool_cents: number
          listener_revenue_cents: number
          month: string
          platform_pool_cents: number
          tips_revenue_cents: number
          total_revenue_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "revenue_pools"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_manage_profile_events: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cancel_freestyle_battle: { Args: { _id: string }; Returns: undefined }
      cast_battle_vote: {
        Args: {
          _choice: string
          _ip?: string
          _round_id: string
          _use_boost?: boolean
          _user_agent?: string
        }
        Returns: Json
      }
      cast_freestyle_vote: {
        Args: { _battle_id: string; _choice: string }
        Returns: Json
      }
      cast_replay_vote: {
        Args: { _choice: string; _match_id: string }
        Returns: Json
      }
      check_rate_limit: {
        Args: {
          _action: string
          _bucket_key: string
          _max_hits: number
          _window_secs: number
        }
        Returns: {
          allowed: boolean
          hits: number
          retry_after_secs: number
        }[]
      }
      control_freestyle_challenge: {
        Args: {
          _action: string
          _id: string
          _scheduled_at?: string
          _stream_id?: string
        }
        Returns: undefined
      }
      create_label: {
        Args: {
          _bio?: string
          _logo_url?: string
          _name: string
          _slug?: string
          _website?: string
        }
        Returns: string
      }
      credit_artist_tip: {
        Args: { _amount_cents: number; _artist_id: string; _source_id: string }
        Returns: undefined
      }
      decide_account_application: {
        Args: {
          _decision: string
          _id: string
          _internal_note: string
          _message: string
        }
        Returns: undefined
      }
      decide_founding_artist: {
        Args: { _action: string; _id: string; _note?: string; _number?: number }
        Returns: number
      }
      deliver_release: { Args: { _release_id: string }; Returns: Json }
      dequeue_matchmaking: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      end_freestyle_battle: { Args: { _id: string }; Returns: undefined }
      enqueue_matchmaking: {
        Args: { _genre?: string; _tier?: string }
        Returns: string
      }
      ensure_host_referral_code: { Args: { _user_id: string }; Returns: string }
      ensure_profile_stream: { Args: { _user_id: string }; Returns: string }
      finalize_account_deletion_earnings: {
        Args: { _stream_id: string }
        Returns: undefined
      }
      finalize_battle_replays: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finalize_expired_freestyle_battles: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finalize_freestyle_battle: { Args: { _id: string }; Returns: undefined }
      finalize_room_earnings: { Args: { _stream_id: string }; Returns: Json }
      founding_log: {
        Args: {
          _action: string
          _founding_id: string
          _name: string
          _note: string
          _number: number
        }
        Returns: undefined
      }
      founding_pick_number: { Args: { _number: number }; Returns: number }
      founding_type_allowed: {
        Args: { _type: string; _uid: string }
        Returns: boolean
      }
      freestyle_deadline_tick: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_admin_subscription_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_artist_earnings_summary: {
        Args: { _artist_id: string }
        Returns: Json
      }
      get_artist_follower_count: {
        Args: { _artist_id: string }
        Returns: number
      }
      get_artist_following_count: {
        Args: { _user_id: string }
        Returns: number
      }
      get_artists_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          banner_url: string
          bio: string
          display_name: string
          genre: string
          genres: string[]
          id: string
          public_id: string
          stage_name: string
          username: string
        }[]
      }
      get_battle_replay: { Args: { _match_id: string }; Returns: Json }
      get_battle_tournament_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_certification_streams: {
        Args: { _artist_id: string }
        Returns: number
      }
      get_creator_balance_cents: {
        Args: { _user_id: string }
        Returns: {
          available_cents: number
          earned_cents: number
          merch_cents: number
          paid_out_cents: number
          pending_cents: number
          tips_cents: number
        }[]
      }
      get_founding_100: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved_at: string
          artist_id: string
          avatar_url: string
          genre: string
          membership_number: number
          name: string
          public_id: string
          state: string
        }[]
      }
      get_founding_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          artist_id: string
          avatar_url: string
          genre: string
          member_type: string
          membership_number: number
          name: string
          public_id: string
          state: string
        }[]
      }
      get_freestyle_display: {
        Args: { _stream_id: string }
        Returns: {
          artist_a_id: string
          artist_b_id: string
          ends_at: string
          id: string
          status: string
          votes_a: number
          votes_b: number
          winner_id: string
        }[]
      }
      get_host_rate: {
        Args: { _user_id: string }
        Returns: {
          percentage: number
          status: string
          tier_name: string
          tier_slug: string
        }[]
      }
      get_label_earnings: {
        Args: { _label_id: string }
        Returns: {
          artist_id: string
          months: number
          paid_cents: number
          pending_cents: number
          total_cents: number
          total_streams: number
        }[]
      }
      get_label_royalty_by_artist: {
        Args: { _label_id: string }
        Returns: {
          artist_id: string
          months: number
          paid_cents: number
          pending_cents: number
          total_cents: number
          total_streams: number
        }[]
      }
      get_label_royalty_history: {
        Args: { _label_id: string }
        Returns: {
          month: string
          paid_cents: number
          pending_cents: number
          streams: number
          total_cents: number
        }[]
      }
      get_label_stream_stats: {
        Args: { _days?: number; _label_id: string }
        Returns: Json
      }
      get_my_account_verification: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_artist_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_artist_referral_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          percentage: number
        }[]
      }
      get_my_labels: {
        Args: Record<PropertyKey, never>
        Returns: {
          label_id: string
          logo_url: string
          member_count: number
          name: string
          role: Database["public"]["Enums"]["label_role"]
          roster_count: number
          slug: string
        }[]
      }
      get_my_last_seen_at: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_legal_status: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_profile_interests: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_my_profile_location: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_my_streaming_analytics: { Args: { p_days?: number }; Returns: Json }
      get_my_track_stream_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          stream_count: number
          track_id: string
        }[]
      }
      get_or_create_profile_stream: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_qualified_stream_counts_by_artist: {
        Args: { p_artist_ids?: string[]; p_days?: number }
        Returns: {
          artist_id: string
          stream_count: number
          unique_listeners: number
        }[]
      }
      get_qualified_stream_counts_by_track: {
        Args: { p_days?: number; p_track_ids?: string[] }
        Returns: {
          stream_count: number
          track_id: string
        }[]
      }
      get_revenue_pool_total: { Args: { _month?: string }; Returns: number }
      get_room_host_estimate: { Args: { _stream_id: string }; Returns: Json }
      get_round_vote_totals: {
        Args: { _round_id: string }
        Returns: {
          a_votes: number
          a_weight: number
          b_votes: number
          b_weight: number
        }[]
      }
      get_song_upload_allowance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_stream_anomaly_summary: { Args: { _days?: number }; Returns: Json }
      get_stream_tip_totals: {
        Args: { p_stream_id: string }
        Returns: {
          tip_count: number
          total_cents: number
        }[]
      }
      get_total_revenue: {
        Args: { _month?: string }
        Returns: {
          ads_cents: number
          artist_cents: number
          listener_cents: number
          month: string
          tips_cents: number
          total_cents: number
        }[]
      }
      get_user_rank: { Args: { _user_id: string }; Returns: string }
      get_user_xp: { Args: { _user_id: string }; Returns: number }
      get_video_engagement: {
        Args: {
          p_offset?: number
          p_parent_id?: string
          p_sort?: string
          p_video_id: string
        }
        Returns: Json
      }
      get_video_upload_allowance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_waitlist_count: { Args: Record<PropertyKey, never>; Returns: number }
      grant_boost_credits_purchase: {
        Args: {
          _credits: number
          _pack_id: string
          _stripe_session_id: string
          _user_id: string
        }
        Returns: number
      }
      grant_play_boost_credits: {
        Args: { _credits: number; _user_id: string }
        Returns: number
      }
      grant_requested_signup_role: {
        Args: { _meta: Json; _user_id: string }
        Returns: undefined
      }
      has_active_artist_access: { Args: { _user_id: string }; Returns: boolean }
      has_active_tunevio_subscription: {
        Args: { _role?: string; _user_id: string }
        Returns: boolean
      }
      has_entitlement: {
        Args: { _perk: string; _user_id: string }
        Returns: boolean
      }
      has_label_access: {
        Args: { _label_id: string; _roles: string[]; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_track_play_count: {
        Args: { _track_id: string }
        Returns: number
      }
      is_current_stream_moderator: {
        Args: { _stream_id: string }
        Returns: boolean
      }
      is_qualified_stream: {
        Args: {
          p_duration: number
          p_env: string
          p_suspicious: boolean
          p_valid: boolean
        }
        Returns: boolean
      }
      is_stream_host: {
        Args: { _stream_id: string; _user_id: string }
        Returns: boolean
      }
      is_stream_host_or_cohost: {
        Args: { _stream_id: string; _user_id: string }
        Returns: boolean
      }
      is_stream_participant: {
        Args: { _stream_id: string; _user_id: string }
        Returns: boolean
      }
      is_valid_battle_genre: { Args: { _g: string }; Returns: boolean }
      label_contract_folder_owner: { Args: { _path: string }; Returns: string }
      label_manages_artist: {
        Args: { _artist_id: string; _roles: string[]; _user_id: string }
        Returns: boolean
      }
      label_role_of: {
        Args: { _label_id: string; _user_id: string }
        Returns: Database["public"]["Enums"]["label_role"]
      }
      legal_require_admin: { Args: Record<PropertyKey, never>; Returns: string }
      list_battle_challengers: {
        Args: { _genre?: string }
        Returns: {
          avatar_url: string
          display_name: string
          genre: string
          tier: string
          user_id: string
        }[]
      }
      list_label_showcases: {
        Args: { _label_id: string }
        Returns: {
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          event_type: string
          id: string
          label_id: string | null
          link_url: string | null
          location: string | null
          mic_drop_booking_enabled: boolean
          mic_drop_timezone: string
          starts_at: string
          status: string
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_recent_battle_replays: {
        Args: { _stream_id: string }
        Returns: string[]
      }
      lock_battle_tournament: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      log_battle_vote_blocked: {
        Args: { _match_id: string; _metadata?: Json; _reason: string }
        Returns: string
      }
      month_bucket: { Args: { _ts: string }; Returns: string }
      nfc_images_owned: {
        Args: { _owner: string; _tabs: Json }
        Returns: boolean
      }
      prepare_account_deletion: { Args: { _user_id: string }; Returns: Json }
      prepare_confirmed_battle: {
        Args: {
          _challenge_id: string
          _rounds?: number
          _seconds?: number
          _stream_id: string
          _track_a?: string
          _track_b?: string
        }
        Returns: string
      }
      pwyw_mark_purchase_paid: {
        Args: {
          _environment: string
          _fee: number
          _payment_intent: string
          _session_id: string
          _tax: number
          _total_collected: number
        }
        Returns: string
      }
      pwyw_purchased_track: {
        Args: { _track_id: string; _user_id: string }
        Returns: boolean
      }
      pwyw_reverse_purchase: {
        Args: { _environment: string; _payment_intent: string; _reason: string }
        Returns: string
      }
      react_to_battle: {
        Args: {
          _action: string
          _artist_id: string
          _battle_id: string
          _ip?: string
          _user_agent?: string
        }
        Returns: Json
      }
      rebuild_artist_vote_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      recompute_play_arena_rankings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      record_artist_referral_commission: {
        Args: {
          _amount_cents: number
          _artist_id: string
          _invoice_id: string
          _plan_role: string
        }
        Returns: number
      }
      record_host_referral_commission: {
        Args: {
          _amount_cents: number
          _invoice_id: string
          _referred_user_id: string
        }
        Returns: number
      }
      record_revenue_event: {
        Args: {
          _amount_cents: number
          _metadata?: Json
          _occurred_at?: string
          _reference_id?: string
          _reference_type?: string
          _source: string
          _user_id?: string
        }
        Returns: string
      }
      record_revenue_ledger: {
        Args: {
          _amount_cents: number
          _metadata?: Json
          _occurred_at?: string
          _source_id: string
          _source_type: string
          _user_id?: string
        }
        Returns: string
      }
      record_stream_event: {
        Args: {
          p_client_session_id?: string
          p_duration_played_seconds: number
          p_full_listen?: boolean
          p_liked?: boolean
          p_metadata?: Json
          p_saved?: boolean
          p_shared?: boolean
          p_track_id: string
        }
        Returns: Json
      }
      refresh_artist_vote_rollups: {
        Args: { _since?: string }
        Returns: number
      }
      request_release_takedown: {
        Args: { _reason: string; _release_id: string }
        Returns: undefined
      }
      reset_round_votes: { Args: { _round_id: string }; Returns: undefined }
      respond_freestyle_challenge: {
        Args: { _accept: boolean; _id: string }
        Returns: undefined
      }
      reverse_host_earning: {
        Args: { _earning_id: string; _reason: string }
        Returns: undefined
      }
      review_account_application: {
        Args: { _decision: string; _id: string; _note: string }
        Returns: undefined
      }
      room_eligible_pool_cents: {
        Args: { _stream_id: string }
        Returns: number
      }
      run_trial_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      save_royalty_catalog_scan: {
        Args: {
          p_coverage: Json
          p_findings: Json
          p_track_id?: string
          p_track_ids: string[]
        }
        Returns: string
      }
      set_host_status: {
        Args: { _host_id: string; _reason: string; _status: string }
        Returns: undefined
      }
      song_audio_identity: { Args: { _audio: string }; Returns: string }
      spend_boost_credit: {
        Args: { _amount?: number; _reason?: string; _reference_id?: string }
        Returns: number
      }
      spend_boost_on_track: {
        Args: { _track_id: string; _weight?: number }
        Returns: {
          new_balance: number
          spend_id: string
        }[]
      }
      split_revenue_pool: {
        Args: { _total_cents: number }
        Returns: {
          artist_pool_cents: number
          incentive_pool_cents: number
          platform_pool_cents: number
        }[]
      }
      start_arena_audience_stream: {
        Args: {
          p_arena_track_id: string
          p_client_session_id?: string
          p_metadata?: Json
        }
        Returns: string
      }
      start_freestyle_battle: {
        Args: {
          _artist_a: string
          _artist_b: string
          _duration: number
          _stream_id: string
        }
        Returns: string
      }
      start_new_battle_tournament: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      store_can_manage: { Args: { _artist: string }; Returns: boolean }
      store_image_owned: {
        Args: { _owner: string; _path: string }
        Returns: boolean
      }
      store_images_owned: {
        Args: { _owner: string; _paths: string[] }
        Returns: boolean
      }
      store_mark_order_paid: {
        Args: {
          _amount: number
          _email: string
          _payment_intent: string
          _session_id: string
          _shipping: Json
        }
        Returns: string
      }
      submit_account_application: {
        Args: { _data: Json; _type: string }
        Returns: string
      }
      submit_freestyle_challenge: {
        Args: { _opponent: string }
        Returns: string
      }
      update_stream_playback_progress: {
        Args: { p_duration_played_seconds: number; p_event_id: string }
        Returns: boolean
      }
      verify_cron_secret: {
        Args: { p_name: string; p_token: string }
        Returns: boolean
      }
      video_is_public: {
        Args: { _is_published: boolean; _review_status: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "user"
        | "host"
        | "artist"
        | "moderator"
        | "member"
        | "listener"
        | "manager"
      battle_reaction_action: "hype" | "pass"
      label_role: "owner" | "manager" | "anr" | "finance"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "user",
        "host",
        "artist",
        "moderator",
        "member",
        "listener",
        "manager",
      ],
      battle_reaction_action: ["hype", "pass"],
      label_role: ["owner", "manager", "anr", "finance"],
    },
  },
} as const
