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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      address_risk_cache: {
        Row: {
          address: string
          checked_at: string
          expires_at: string
          id: string
          reasons: Json | null
          risk_level: string
          risk_score: number
          source: string
        }
        Insert: {
          address: string
          checked_at?: string
          expires_at?: string
          id?: string
          reasons?: Json | null
          risk_level: string
          risk_score: number
          source: string
        }
        Update: {
          address?: string
          checked_at?: string
          expires_at?: string
          id?: string
          reasons?: Json | null
          risk_level?: string
          risk_score?: number
          source?: string
        }
        Relationships: []
      }
      order_steps: {
        Row: {
          chain: Database["public"]["Enums"]["chain_type"]
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          order_id: string
          started_at: string | null
          status: string
          step_name: string
          tx_hash: string | null
        }
        Insert: {
          chain: Database["public"]["Enums"]["chain_type"]
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          order_id: string
          started_at?: string | null
          status?: string
          step_name: string
          tx_hash?: string | null
        }
        Update: {
          chain?: Database["public"]["Enums"]["chain_type"]
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          order_id?: string
          started_at?: string | null
          status?: string
          step_name?: string
          tx_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_steps_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          actual_output: number | null
          amount: number
          bridge_tx_hash: string | null
          created_at: string
          deposit_tx_hash: string | null
          destination_address: string
          destination_chain: Database["public"]["Enums"]["chain_type"]
          destination_token: string
          error_message: string | null
          estimated_output: number | null
          fee: number | null
          final_tx_hash: string | null
          id: string
          platform_fee: number | null
          platform_fee_address: string | null
          platform_fee_rate: number | null
          risk_level: string | null
          risk_score: number | null
          source_chain: Database["public"]["Enums"]["chain_type"]
          source_token: string
          status: Database["public"]["Enums"]["order_status"]
          swap_tx_hash: string | null
          updated_at: string
          user_wallet_address: string
        }
        Insert: {
          actual_output?: number | null
          amount: number
          bridge_tx_hash?: string | null
          created_at?: string
          deposit_tx_hash?: string | null
          destination_address: string
          destination_chain: Database["public"]["Enums"]["chain_type"]
          destination_token: string
          error_message?: string | null
          estimated_output?: number | null
          fee?: number | null
          final_tx_hash?: string | null
          id?: string
          platform_fee?: number | null
          platform_fee_address?: string | null
          platform_fee_rate?: number | null
          risk_level?: string | null
          risk_score?: number | null
          source_chain?: Database["public"]["Enums"]["chain_type"]
          source_token?: string
          status?: Database["public"]["Enums"]["order_status"]
          swap_tx_hash?: string | null
          updated_at?: string
          user_wallet_address: string
        }
        Update: {
          actual_output?: number | null
          amount?: number
          bridge_tx_hash?: string | null
          created_at?: string
          deposit_tx_hash?: string | null
          destination_address?: string
          destination_chain?: Database["public"]["Enums"]["chain_type"]
          destination_token?: string
          error_message?: string | null
          estimated_output?: number | null
          fee?: number | null
          final_tx_hash?: string | null
          id?: string
          platform_fee?: number | null
          platform_fee_address?: string | null
          platform_fee_rate?: number | null
          risk_level?: string | null
          risk_score?: number | null
          source_chain?: Database["public"]["Enums"]["chain_type"]
          source_token?: string
          status?: Database["public"]["Enums"]["order_status"]
          swap_tx_hash?: string | null
          updated_at?: string
          user_wallet_address?: string
        }
        Relationships: []
      }
      privacy_eth_transfers: {
        Row: {
          amount_eth: number
          created_at: string
          error_message: string | null
          id: string
          note: string | null
          recipient: string
          status: string
          tx_hash: string | null
          updated_at: string
          via_private_relay: boolean
          wallet_address: string
        }
        Insert: {
          amount_eth: number
          created_at?: string
          error_message?: string | null
          id?: string
          note?: string | null
          recipient: string
          status?: string
          tx_hash?: string | null
          updated_at?: string
          via_private_relay?: boolean
          wallet_address: string
        }
        Update: {
          amount_eth?: number
          created_at?: string
          error_message?: string | null
          id?: string
          note?: string | null
          recipient?: string
          status?: string
          tx_hash?: string | null
          updated_at?: string
          via_private_relay?: boolean
          wallet_address?: string
        }
        Relationships: []
      }
      privacy_settings: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          max_gas_increase_percent: number
          provider: string
          updated_at: string
          wallet_address: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          max_gas_increase_percent?: number
          provider?: string
          updated_at?: string
          wallet_address: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          max_gas_increase_percent?: number
          provider?: string
          updated_at?: string
          wallet_address?: string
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
      chain_type: "tron" | "ethereum" | "bsc"
      order_status:
        | "pending"
        | "deposited"
        | "bridging"
        | "swapping"
        | "completed"
        | "failed"
        | "refunded"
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
    Enums: {
      chain_type: ["tron", "ethereum", "bsc"],
      order_status: [
        "pending",
        "deposited",
        "bridging",
        "swapping",
        "completed",
        "failed",
        "refunded",
      ],
    },
  },
} as const
