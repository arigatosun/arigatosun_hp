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
      categories: {
        Row: {
          created_at: string
          display_order: number
          id: string
          label: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          label: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          label?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      news: {
        Row: {
          category_id: string | null
          content: Json
          created_at: string
          description: string | null
          id: string
          published_at: string | null
          slug: string
          slug_year: number
          status: string
          thumbnail_alt: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          content?: Json
          created_at?: string
          description?: string | null
          id?: string
          published_at?: string | null
          slug: string
          slug_year: number
          status?: string
          thumbnail_alt?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          content?: Json
          created_at?: string
          description?: string | null
          id?: string
          published_at?: string | null
          slug?: string
          slug_year?: number
          status?: string
          thumbnail_alt?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      news_ai_drafts: {
        Row: {
          checks: Json
          created_at: string
          input: Json
          news_id: string
          questions: Json
          revisions: Json
          updated_at: string
        }
        Insert: {
          checks?: Json
          created_at?: string
          input: Json
          news_id: string
          questions?: Json
          revisions?: Json
          updated_at?: string
        }
        Update: {
          checks?: Json
          created_at?: string
          input?: Json
          news_id?: string
          questions?: Json
          revisions?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_ai_drafts_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: true
            referencedRelation: "news"
            referencedColumns: ["id"]
          },
        ]
      }
      works: {
        Row: {
          body: Json | null
          card: Json
          catchcopy: string | null
          categories: string[]
          client_name: string
          client_name_en: string | null
          created_at: string
          credit: Json | null
          description: string | null
          display_order: number
          hero: Json | null
          id: string
          interview_slug: string | null
          kind: string
          legacy_layout: Json | null
          links: Json
          project_name: string | null
          published_at: string | null
          related_work_ids: string[]
          slug: string
          status: string
          summary: string | null
          updated_at: string
        }
        Insert: {
          body?: Json | null
          card?: Json
          catchcopy?: string | null
          categories?: string[]
          client_name?: string
          client_name_en?: string | null
          created_at?: string
          credit?: Json | null
          description?: string | null
          display_order?: number
          hero?: Json | null
          id?: string
          interview_slug?: string | null
          kind: string
          legacy_layout?: Json | null
          links?: Json
          project_name?: string | null
          published_at?: string | null
          related_work_ids?: string[]
          slug: string
          status?: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          body?: Json | null
          card?: Json
          catchcopy?: string | null
          categories?: string[]
          client_name?: string
          client_name_en?: string | null
          created_at?: string
          credit?: Json | null
          description?: string | null
          display_order?: number
          hero?: Json | null
          id?: string
          interview_slug?: string | null
          kind?: string
          legacy_layout?: Json | null
          links?: Json
          project_name?: string | null
          published_at?: string | null
          related_work_ids?: string[]
          slug?: string
          status?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      work_ai_drafts: {
        Row: {
          archive_entry_id: string | null
          catchcopy_options: Json
          checks: Json
          created_at: string
          id: string
          input: Json
          questions: Json
          revisions: Json
          updated_at: string
          work_id: string | null
        }
        Insert: {
          archive_entry_id?: string | null
          catchcopy_options?: Json
          checks?: Json
          created_at?: string
          id?: string
          input: Json
          questions?: Json
          revisions?: Json
          updated_at?: string
          work_id?: string | null
        }
        Update: {
          archive_entry_id?: string | null
          catchcopy_options?: Json
          checks?: Json
          created_at?: string
          id?: string
          input?: Json
          questions?: Json
          revisions?: Json
          updated_at?: string
          work_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "work_ai_drafts_archive_entry_id_fkey"
            columns: ["archive_entry_id"]
            isOneToOne: true
            referencedRelation: "work_archive_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_ai_drafts_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: true
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      work_archive_entries: {
        Row: {
          body: Json
          card_aspect: string | null
          created_at: string
          credit: Json
          credit_data: Json | null
          display_order: number
          extended: boolean
          heading: string
          id: string
          images: Json
          published_at: string | null
          source_work_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          body?: Json
          card_aspect?: string | null
          created_at?: string
          credit?: Json
          credit_data?: Json | null
          display_order?: number
          extended?: boolean
          heading?: string
          id?: string
          images?: Json
          published_at?: string | null
          source_work_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          body?: Json
          card_aspect?: string | null
          created_at?: string
          credit?: Json
          credit_data?: Json | null
          display_order?: number
          extended?: boolean
          heading?: string
          id?: string
          images?: Json
          published_at?: string | null
          source_work_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_archive_entries_source_work_id_fkey"
            columns: ["source_work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      work_options: {
        Row: {
          created_at: string
          display_order: number
          id: string
          kind: string
          label: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          kind: string
          label: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          kind?: string
          label?: string
        }
        Relationships: []
      }
      ai_usage_logs: {
        Row: {
          action: string
          cache_creation_input_tokens: number
          cache_read_input_tokens: number
          cost_usd: number | null
          created_at: string
          feature: string
          id: string
          input_tokens: number
          model: string
          output_tokens: number
          target_id: string | null
        }
        Insert: {
          action: string
          cache_creation_input_tokens?: number
          cache_read_input_tokens?: number
          cost_usd?: number | null
          created_at?: string
          feature: string
          id?: string
          input_tokens?: number
          model: string
          output_tokens?: number
          target_id?: string | null
        }
        Update: {
          action?: string
          cache_creation_input_tokens?: number
          cache_read_input_tokens?: number
          cost_usd?: number | null
          created_at?: string
          feature?: string
          id?: string
          input_tokens?: number
          model?: string
          output_tokens?: number
          target_id?: string | null
        }
        Relationships: []
      }
      arigato_chat_logs: {
        Row: {
          char_count: number
          created_at: string
          id: string
          question: string
          topic: string
        }
        Insert: {
          char_count: number
          created_at?: string
          id?: string
          question: string
          topic: string
        }
        Update: {
          char_count?: number
          created_at?: string
          id?: string
          question?: string
          topic?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
