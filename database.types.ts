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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      anon_credential_map: {
        Row: {
          auth_uid: string
          created_at: string
          credential_id: string
        }
        ComputedFields: never
        Insert: {
          auth_uid: string
          created_at?: string
          credential_id: string
        }
        Update: {
          auth_uid?: string
          created_at?: string
          credential_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anon_credential_map_auth_uid_fkey"
            columns: ["auth_uid"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          audio_language: string
          background_rotation: boolean
          language: string
          owner_id: string
          parental_locked: boolean
          parental_pin: string
          player: string
          quality: string
          remote_sensitivity: string
          subtitle_language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_language?: string
          background_rotation?: boolean
          language?: string
          owner_id?: string
          parental_locked?: boolean
          parental_pin?: string
          player?: string
          quality?: string
          remote_sensitivity?: string
          subtitle_language?: string
          updated_at?: string
        }
        Update: {
          audio_language?: string
          background_rotation?: boolean
          language?: string
          owner_id?: string
          parental_locked?: boolean
          parental_pin?: string
          player?: string
          quality?: string
          remote_sensitivity?: string
          subtitle_language?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          category: string | null
          channel_id: string
          channel_logo: string | null
          channel_name: string
          channel_url: string | null
          created_at: string
          id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          channel_id: string
          channel_logo?: string | null
          channel_name: string
          channel_url?: string | null
          created_at?: string
          id?: string
          owner_id?: string
        }
        Update: {
          category?: string | null
          channel_id?: string
          channel_logo?: string | null
          channel_name?: string
          channel_url?: string | null
          created_at?: string
          id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pairing_sessions: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          owner_id: string
          payload: Json | null
          status: Database["public"]["Enums"]["pairing_status"]
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          owner_id?: string
          payload?: Json | null
          status?: Database["public"]["Enums"]["pairing_status"]
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          owner_id?: string
          payload?: Json | null
          status?: Database["public"]["Enums"]["pairing_status"]
        }
        Relationships: [
          {
            foreignKeyName: "pairing_sessions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          channel_count: number
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          m3u_url: string | null
          mac_address: string | null
          name: string
          owner_id: string
          password: string | null
          server_url: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          type: Database["public"]["Enums"]["subscription_type"]
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          channel_count?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          m3u_url?: string | null
          mac_address?: string | null
          name: string
          owner_id?: string
          password?: string | null
          server_url?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          type: Database["public"]["Enums"]["subscription_type"]
          updated_at?: string
          username?: string | null
        }
        Update: {
          channel_count?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          m3u_url?: string | null
          mac_address?: string | null
          name?: string
          owner_id?: string
          password?: string | null
          server_url?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          type?: Database["public"]["Enums"]["subscription_type"]
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_history: {
        Row: {
          duration_seconds: number
          episode: number | null
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          media_id: string
          owner_id: string
          position_seconds: number
          poster: string | null
          season: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          duration_seconds?: number
          episode?: number | null
          id?: string
          kind: Database["public"]["Enums"]["media_kind"]
          media_id: string
          owner_id?: string
          position_seconds?: number
          poster?: string | null
          season?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          duration_seconds?: number
          episode?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          media_id?: string
          owner_id?: string
          position_seconds?: number
          poster?: string | null
          season?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_history_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_role: {
        Args: { uid: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
    }
    Enums: {
      media_kind: "film" | "series" | "channel"
      pairing_status: "waiting" | "received" | "consumed"
      subscription_status: "active" | "expired" | "error"
      subscription_type: "xtream" | "m3u" | "m3u8" | "stalker"
      user_role: "user" | "admin"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      media_kind: ["film", "series", "channel"],
      pairing_status: ["waiting", "received", "consumed"],
      subscription_status: ["active", "expired", "error"],
      subscription_type: ["xtream", "m3u", "m3u8", "stalker"],
      user_role: ["user", "admin"],
    },
  },
} as const
