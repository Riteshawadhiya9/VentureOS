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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      demo_bookings: {
        Row: { id: string; slot_id: string; mentor_id: string; requester_id: string; status: string; created_at: string }
        Insert: { id?: string; slot_id: string; mentor_id: string; requester_id: string; status?: string; created_at?: string }
        Update: { status?: string }
        Relationships: []
      }
      applications: {
        Row: {
          cover_note: string | null
          created_at: string
          id: string
          job_id: string
          resume_document_id: string | null
          status: string
          talent_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_note?: string | null
          created_at?: string
          id?: string
          job_id: string
          resume_document_id?: string | null
          status?: string
          talent_id: string
          updated_at?: string
        }
        Update: {
          cover_note?: string | null
          created_at?: string
          id?: string
          job_id?: string
          resume_document_id?: string | null
          status?: string
          talent_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_resume_document_id_fkey"
            columns: ["resume_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_talent_id_fkey"
            columns: ["talent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      bookings: {
        Row: {
          created_at: string
          id: string
          meeting_note: string | null
          requester_id: string
          slot_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meeting_note?: string | null
          requester_id: string
          slot_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          meeting_note?: string | null
          requester_id?: string
          slot_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "mentor_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          post_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          post_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          created_at: string
          id: string
          pair_high: string | null
          pair_low: string | null
          recipient_id: string
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pair_high?: never
          pair_low?: never
          recipient_id: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          pair_high?: never
          pair_low?: never
          recipient_id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          created_at: string
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      conversations: {
        Row: {
          connection_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          id?: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
        ]
      }
      document_access: {
        Row: {
          created_at: string
          decided_by: string | null
          document_id: string
          expires_at: string | null
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_by?: string | null
          document_id: string
          expires_at?: string | null
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_by?: string | null
          document_id?: string
          expires_at?: string | null
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_access_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "document_access_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_access_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          id: string
          kind: string
          mime_type: string
          owner_id: string
          size_bytes: number
          startup_id: string | null
          status: string
          storage_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          mime_type: string
          owner_id: string
          size_bytes: number
          startup_id?: string | null
          status?: string
          storage_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          mime_type?: string
          owner_id?: string
          size_bytes?: number
          startup_id?: string | null
          status?: string
          storage_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "documents_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "startups"
            referencedColumns: ["id"]
          },
        ]
      }
      funding_opportunities: {
        Row: {
          created_at: string
          deadline: string | null
          eligibility: string | null
          id: string
          source_url: string
          source_version: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deadline?: string | null
          eligibility?: string | null
          id?: string
          source_url: string
          source_version?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deadline?: string | null
          eligibility?: string | null
          id?: string
          source_url?: string
          source_version?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      funding_tracking: {
        Row: {
          created_at: string
          opportunity_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          opportunity_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          opportunity_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funding_tracking_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "funding_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_tracking_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      investment_interests: {
        Row: {
          created_at: string
          investor_id: string
          startup_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          investor_id: string
          startup_id: string
          status?: string
        }
        Update: {
          created_at?: string
          investor_id?: string
          startup_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "investment_interests_investor_id_fkey"
            columns: ["investor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "investment_interests_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "startups"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_profiles: {
        Row: {
          check_max: number | null
          check_min: number | null
          created_at: string
          geography: string[]
          sectors: string[]
          stages: string[]
          thesis: string | null
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          check_max?: number | null
          check_min?: number | null
          created_at?: string
          geography?: string[]
          sectors?: string[]
          stages?: string[]
          thesis?: string | null
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          check_max?: number | null
          check_min?: number | null
          created_at?: string
          geography?: string[]
          sectors?: string[]
          stages?: string[]
          thesis?: string | null
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "investor_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      jobs: {
        Row: {
          compensation: Json | null
          created_at: string
          creator_id: string
          description: string
          employment_type: string | null
          id: string
          location: string | null
          skills: string[]
          startup_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compensation?: Json | null
          created_at?: string
          creator_id: string
          description: string
          employment_type?: string | null
          id?: string
          location?: string | null
          skills?: string[]
          startup_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          compensation?: Json | null
          created_at?: string
          creator_id?: string
          description?: string
          employment_type?: string | null
          id?: string
          location?: string | null
          skills?: string[]
          startup_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "jobs_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "startups"
            referencedColumns: ["id"]
          },
        ]
      }
      likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mentor_profiles: {
        Row: {
          created_at: string
          expertise: string[]
          headline: string | null
          hourly_rate: number | null
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expertise?: string[]
          headline?: string | null
          hourly_rate?: number | null
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          expertise?: string[]
          headline?: string | null
          hourly_rate?: number | null
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mentor_slots: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          mentor_id: string
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          mentor_id: string
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          mentor_id?: string
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_slots_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          client_key: string | null
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          client_key?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          client_key?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      message_read_receipts: {
        Row: { message_id: string; user_id: string; read_at: string }
        Insert: { message_id: string; user_id: string; read_at?: string }
        Update: { message_id?: string; user_id?: string; read_at?: string }
        Relationships: [
          { foreignKeyName: "message_read_receipts_message_id_fkey"; columns: ["message_id"]; isOneToOne: false; referencedRelation: "messages"; referencedColumns: ["id"] },
          { foreignKeyName: "message_read_receipts_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          entity_id: string | null
          id: string
          kind: string
          payload: NonNullable<Json>
          read_at: string | null
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          id?: string
          kind: string
          payload?: NonNullable<Json>
          read_at?: string | null
          recipient_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          bio: string | null
          created_at: string
          location: string | null
          name: string
          onboarding_status: string
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          bio?: string | null
          created_at?: string
          location?: string | null
          name?: string
          onboarding_status?: string
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_path?: string | null
          bio?: string | null
          created_at?: string
          location?: string | null
          name?: string
          onboarding_status?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          id: string
          moderator_id: string | null
          reason: string
          reporter_id: string
          resolution: string | null
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          moderator_id?: string | null
          reason: string
          reporter_id: string
          resolution?: string | null
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          moderator_id?: string | null
          reason?: string
          reporter_id?: string
          resolution?: string | null
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_moderator_id_fkey"
            columns: ["moderator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      saved_items: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      startup_members: {
        Row: {
          created_at: string
          member_role: string
          startup_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          member_role?: string
          startup_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          member_role?: string
          startup_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "startup_members_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "startups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "startup_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      startups: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          funding_goal: number | null
          id: string
          industry: string | null
          location: string | null
          logo_path: string | null
          name: string
          owner_id: string
          slug: string
          stage: string | null
          status: string
          tagline: string | null
          team_size: number | null
          updated_at: string
          verified_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          funding_goal?: number | null
          id?: string
          industry?: string | null
          location?: string | null
          logo_path?: string | null
          name: string
          owner_id: string
          slug: string
          stage?: string | null
          status?: string
          tagline?: string | null
          team_size?: number | null
          updated_at?: string
          verified_at?: string | null
          website?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          funding_goal?: number | null
          id?: string
          industry?: string | null
          location?: string | null
          logo_path?: string | null
          name?: string
          owner_id?: string
          slug?: string
          stage?: string | null
          status?: string
          tagline?: string | null
          team_size?: number | null
          updated_at?: string
          verified_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "startups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      talent_profiles: {
        Row: {
          created_at: string
          experience_years: number | null
          location: string | null
          preferences: NonNullable<Json>
          skills: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experience_years?: number | null
          location?: string | null
          preferences?: NonNullable<Json>
          skills?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          experience_years?: number | null
          location?: string | null
          preferences?: NonNullable<Json>
          skills?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      verification_requests: {
        Row: {
          created_at: string
          decided_by: string | null
          decision_reason: string | null
          evidence_path: string | null
          id: string
          requester_id: string
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_by?: string | null
          decision_reason?: string | null
          evidence_path?: string | null
          id?: string
          requester_id: string
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_by?: string | null
          decision_reason?: string | null
          evidence_path?: string | null
          id?: string
          requester_id?: string
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "verification_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      knowledge_sources: {
        Row: { id: string; title: string; source_kind: string; visibility: string; owner_id: string | null; document_id: string | null; source_url: string | null; status: string; ingestion_status: string; source_version: number; content_sha256: string | null; embedding_model: string; external_processing_approved_at: string | null; external_processing_approved_by: string | null; created_by: string; created_at: string; updated_at: string }
        Insert: { id?: string; title: string; source_kind: string; visibility: string; owner_id?: string | null; document_id?: string | null; source_url?: string | null; status?: string; ingestion_status?: string; source_version?: number; content_sha256?: string | null; embedding_model?: string; external_processing_approved_at?: string | null; external_processing_approved_by?: string | null; created_by: string; created_at?: string; updated_at?: string }
        Update: { id?: string; title?: string; source_kind?: string; visibility?: string; owner_id?: string | null; document_id?: string | null; source_url?: string | null; status?: string; ingestion_status?: string; source_version?: number; content_sha256?: string | null; embedding_model?: string; external_processing_approved_at?: string | null; external_processing_approved_by?: string | null; created_by?: string; created_at?: string; updated_at?: string }
        Relationships: []
      }
      knowledge_chunks: {
        Row: { id: string; source_id: string; source_version: number; chunk_index: number; page_number: number | null; start_offset: number; end_offset: number; content: string; embedding: string; embedding_model: string; created_at: string }
        Insert: { id?: string; source_id: string; source_version: number; chunk_index: number; page_number?: number | null; start_offset: number; end_offset: number; content: string; embedding: string; embedding_model?: string; created_at?: string }
        Update: { id?: string; source_id?: string; source_version?: number; chunk_index?: number; page_number?: number | null; start_offset?: number; end_offset?: number; content?: string; embedding?: string; embedding_model?: string; created_at?: string }
        Relationships: [{ foreignKeyName: "knowledge_chunks_source_id_fkey"; columns: ["source_id"]; isOneToOne: false; referencedRelation: "knowledge_sources"; referencedColumns: ["id"] }]
      }
      copilot_conversations: {
        Row: { id: string; owner_id: string; title: string; created_at: string; updated_at: string }
        Insert: { id?: string; owner_id: string; title?: string; created_at?: string; updated_at?: string }
        Update: { id?: string; owner_id?: string; title?: string; created_at?: string; updated_at?: string }
        Relationships: [{ foreignKeyName: "copilot_conversations_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["user_id"] }]
      }
      copilot_messages: {
        Row: { id: string; conversation_id: string; author_id: string; role: string; content: string; citations: Json; request_key: string | null; provider: string | null; model: string | null; input_tokens: number | null; output_tokens: number | null; latency_ms: number | null; created_at: string }
        Insert: { id?: string; conversation_id: string; author_id: string; role: string; content: string; citations?: Json; request_key?: string | null; provider?: string | null; model?: string | null; input_tokens?: number | null; output_tokens?: number | null; latency_ms?: number | null; created_at?: string }
        Update: { id?: string; conversation_id?: string; author_id?: string; role?: string; content?: string; citations?: Json; request_key?: string | null; provider?: string | null; model?: string | null; input_tokens?: number | null; output_tokens?: number | null; latency_ms?: number | null; created_at?: string }
        Relationships: [{ foreignKeyName: "copilot_messages_conversation_id_fkey"; columns: ["conversation_id"]; isOneToOne: false; referencedRelation: "copilot_conversations"; referencedColumns: ["id"] }]
      }
    }
    Views: {
      profile_summaries: {
        Row: { user_id: string | null; name: string | null; role: string | null; avatar_path: string | null }
        Relationships: []
      }
    }
    Functions: {
      demo_booking_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      manage_demo_booking: {
        Args: { p_action: string; p_id: string }
        Returns: string
      }
      admin_access_status: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      reserve_phase15_upload: {
        Args: { p_user: string; p_kind: string; p_name: string }
        Returns: undefined
      }
      finish_phase15_upload: {
        Args: { p_user: string; p_bucket: string; p_name: string; p_success: boolean }
        Returns: boolean
      }
      complete_phase15_cleanup: {
        Args: { p_user: string; p_bucket: string; p_name: string }
        Returns: undefined
      }
      consume_password_quota: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      admin_resolve_case: {
        Args: {
          p_case_id: string
          p_case_type: string
          p_decision: string
          p_reason: string
        }
        Returns: undefined
      }
      get_open_mentor_slots: {
        Args: { p_mentor_id?: string; p_limit?: number }
        Returns: { slot_id: string; mentor_id: string; starts_at: string; ends_at: string }[]
      }
      manage_mentorship: {
        Args: { p_action: string; p_id?: string; p_start?: string; p_end?: string; p_note?: string }
        Returns: string
      }
      replace_pitch_deck: {
        Args: {
          p_startup_id: string
          p_expected_document_id: string | null
          p_new_document_id: string
          p_storage_key: string
          p_size_bytes: number
        }
        Returns: string | null
      }
      get_requestable_pitch_deck: {
        Args: { p_startup_id: string }
        Returns: {
          document_id: string
          request_status: string
        }[]
      }
      request_pitch_deck_access: {
        Args: { p_startup_id: string }
        Returns: string
      }
      open_connection_conversation: { Args: { p_connection_id: string }; Returns: string }
      mark_conversation_read: { Args: { p_conversation_id: string; p_message_ids: string[] }; Returns: string }
      unread_message_count: { Args: { p_conversation_id: string }; Returns: number }
      mark_notification_read: { Args: { p_id: string }; Returns: boolean }
      mark_all_notifications_read: { Args: Record<PropertyKey, never>; Returns: number }
      copilot_retrieve: { Args: { p_embedding: number[]; p_limit?: number }; Returns: { chunk_id: string; source_id: string; source_title: string; source_version: number; page_number: number | null; content: string; visibility: string; external_processing_approved: boolean; source_url: string | null; source_document_id: string | null; source_kind: string; document_kind: string | null; similarity: number }[] }
      copilot_store_answer: { Args: { p_conversation_id: string; p_owner_id: string; p_content: string; p_citations: Json; p_evidence: Json; p_provider: string; p_model: string; p_input_tokens: number | null; p_output_tokens: number | null; p_latency_ms: number | null }; Returns: string }
      copilot_set_private_source_consent: { Args: { p_source_id: string; p_approved: boolean }; Returns: boolean }
      copilot_revoke_private_source: { Args: { p_source_id: string }; Returns: boolean }
      replace_knowledge_source_index: { Args: { p_source_id: string; p_expected_version: number; p_sha256: string; p_chunks: Json }; Returns: number }
      consume_copilot_quota: { Args: Record<PropertyKey, never>; Returns: boolean }
      copilot_begin_request: { Args: { p_request_id: string }; Returns: Json }
      copilot_end_request: { Args: { p_user: string; p_request_id: string; p_success: boolean }; Returns: undefined }
      copilot_reserve_provider: { Args: { p_user: string; p_request_id: string; p_provider: string; p_tokens: number; p_index: boolean }; Returns: Json }
      copilot_finish_provider: { Args: { p_provider: string; p_lease: string; p_outcome: string; p_delay: number }; Returns: undefined }
      copilot_begin_index: { Args: { p_source: string; p_hash: string }; Returns: Json }
      copilot_end_index: { Args: { p_source: string; p_lease: string }; Returns: undefined }
      copilot_cache_get: { Args: { p_key: string }; Returns: Json }
      copilot_cache_put: { Args: { p_key: string; p_answer: Json; p_evidence: Json }; Returns: undefined }
      copilot_usage_admin: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
