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
      facilitator_allowlist: {
        Row: {
          added_by: string | null
          created_at: string
          email: string
          id: string
          is_super_admin: boolean
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          email: string
          id?: string
          is_super_admin?: boolean
        }
        Update: {
          added_by?: string | null
          created_at?: string
          email?: string
          id?: string
          is_super_admin?: boolean
        }
        Relationships: []
      }
      form_responses: {
        Row: {
          answers: NonNullable<Json>
          attendee_id: string
          form_id: string
          id: string
          reopened_at: string | null
          session_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          attendee_id: string
          form_id: string
          id?: string
          reopened_at?: string | null
          session_id: string
          submitted_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          attendee_id?: string
          form_id?: string
          id?: string
          reopened_at?: string | null
          session_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_responses_attendee_id_fkey"
            columns: ["attendee_id"]
            isOneToOne: false
            referencedRelation: "session_attendees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_responses_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "session_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workshop_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_attendees: {
        Row: {
          access_revoked: boolean
          access_token: string
          attendance_note: string | null
          attendance_status: string
          attendee_group: string
          created_at: string
          email: string
          full_name: string
          id: string
          presence_confirmed: boolean
          presence_confirmed_at: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          access_revoked?: boolean
          access_token: string
          attendance_note?: string | null
          attendance_status?: string
          attendee_group?: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          presence_confirmed?: boolean
          presence_confirmed_at?: string | null
          session_id: string
        }
        Update: {
          access_revoked?: boolean
          access_token?: string
          attendance_note?: string | null
          attendance_status?: string
          attendee_group?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          presence_confirmed?: boolean
          presence_confirmed_at?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_attendees_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workshop_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_files: {
        Row: {
          created_at: string
          file_size_bytes: number
          file_type: string
          id: string
          is_downloadable: boolean
          mime_type: string
          public_url: string
          recipient_ids: string[] | null
          session_id: string
          storage_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_size_bytes: number
          file_type: string
          id?: string
          is_downloadable?: boolean
          mime_type: string
          public_url: string
          recipient_ids?: string[] | null
          session_id: string
          storage_path: string
          title: string
        }
        Update: {
          created_at?: string
          file_size_bytes?: number
          file_type?: string
          id?: string
          is_downloadable?: boolean
          mime_type?: string
          public_url?: string
          recipient_ids?: string[] | null
          session_id?: string
          storage_path?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_files_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workshop_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_forms: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          questions: NonNullable<Json>
          recipient_ids: string[] | null
          session_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          questions?: NonNullable<Json>
          recipient_ids?: string[] | null
          session_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          questions?: NonNullable<Json>
          recipient_ids?: string[] | null
          session_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_forms_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workshop_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_links: {
        Row: {
          attendee_id: string | null
          created_at: string
          description: string | null
          id: string
          recipient_ids: string[] | null
          session_id: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          attendee_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          recipient_ids?: string[] | null
          session_id: string
          title: string
          url: string
        }
        Update: {
          attendee_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          recipient_ids?: string[] | null
          session_id?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_links_attendee_id_fkey"
            columns: ["attendee_id"]
            isOneToOne: false
            referencedRelation: "session_attendees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_links_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workshop_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_sessions: {
        Row: {
          audience_type: string
          created_at: string
          facilitator_id: string
          id: string
          join_code: string
          location: string | null
          men_divisions: string[]
          session_date: string
          status: string
          title: string
          women_divisions: string[]
        }
        ComputedFields: never
        Insert: {
          audience_type: string
          created_at?: string
          facilitator_id: string
          id?: string
          join_code: string
          location?: string | null
          men_divisions?: string[]
          session_date?: string
          status?: string
          title: string
          women_divisions?: string[]
        }
        Update: {
          audience_type?: string
          created_at?: string
          facilitator_id?: string
          id?: string
          join_code?: string
          location?: string | null
          men_divisions?: string[]
          session_date?: string
          status?: string
          title?: string
          women_divisions?: string[]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_allowed_facilitator: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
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
