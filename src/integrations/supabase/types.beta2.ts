
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "booster_pity": {
                  Row: {
                    "counter": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "counter"?: number,"user_id": string
                  }
                  Update: {
                    "counter"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booster_pity_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cards": {
                  Row: {
                    "active": boolean,"anilist_id": number | null,"category": string | null,"description": string,"draw_packs": (string)[],"id": string,"image_position": string | null,"image_scale": number | null,"image_url": string | null,"is_custom_transcendance": boolean,"is_transcendance": boolean,"metadata": NonNullable<Json>,"name": string,"pack_ids": (string)[] | null,"popularity": number,"quote": string | null,"rarity": Database["public"]['Enums']["card_rarity"],"role": string | null,"series": string | null,"sort_order": number,"subtitle_text": string | null,"title": string,"transcendance_series_number": string | null,"voice_audio_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"anilist_id"?: number | null,"category"?: string | null,"description"?: string,"draw_packs"?: (string)[],"id": string,"image_position"?: string | null,"image_scale"?: number | null,"image_url"?: string | null,"is_custom_transcendance"?: boolean,"is_transcendance"?: boolean,"metadata"?: NonNullable<Json>,"name": string,"pack_ids"?: (string)[] | null,"popularity"?: number,"quote"?: string | null,"rarity": Database["public"]['Enums']["card_rarity"],"role"?: string | null,"series"?: string | null,"sort_order"?: number,"subtitle_text"?: string | null,"title": string,"transcendance_series_number"?: string | null,"voice_audio_url"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"anilist_id"?: number | null,"category"?: string | null,"description"?: string,"draw_packs"?: (string)[],"id"?: string,"image_position"?: string | null,"image_scale"?: number | null,"image_url"?: string | null,"is_custom_transcendance"?: boolean,"is_transcendance"?: boolean,"metadata"?: NonNullable<Json>,"name"?: string,"pack_ids"?: (string)[] | null,"popularity"?: number,"quote"?: string | null,"rarity"?: Database["public"]['Enums']["card_rarity"],"role"?: string | null,"series"?: string | null,"sort_order"?: number,"subtitle_text"?: string | null,"title"?: string,"transcendance_series_number"?: string | null,"voice_audio_url"?: string | null
                  }
                  Relationships: [

                  ]
                },"friendships": {
                  Row: {
                    "addressee_id": string,"created_at": string,"id": string,"requester_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "addressee_id": string,"created_at"?: string,"id"?: string,"requester_id": string,"status"?: string
                  }
                  Update: {
                    "addressee_id"?: string,"created_at"?: string,"id"?: string,"requester_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "friendships_addressee_id_fkey"
      columns: ["addressee_id"]
isOneToOne: false
      referencedRelation: "player_usernames"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "friendships_requester_id_fkey"
      columns: ["requester_id"]
isOneToOne: false
      referencedRelation: "player_usernames"
      referencedColumns: ["user_id"]
    }
                  ]
                },"market_card_prices": {
                  Row: {
                    "calculated_at": string,"card_id": string,"circulating_copies": number,"current_price": number,"form": string,"previous_price": number,"unique_owners": number
                  }
                  ComputedFields: never
                  Insert: {
                    "calculated_at"?: string,"card_id": string,"circulating_copies"?: number,"current_price": number,"form": string,"previous_price": number,"unique_owners"?: number
                  }
                  Update: {
                    "calculated_at"?: string,"card_id"?: string,"circulating_copies"?: number,"current_price"?: number,"form"?: string,"previous_price"?: number,"unique_owners"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "market_card_prices_card_id_form_fkey"
      columns: ["card_id","form"]
isOneToOne: true
      referencedRelation: "market_card_references"
      referencedColumns: ["card_id","form"]
    }
                  ]
                },"market_card_references": {
                  Row: {
                    "card_id": string,"floor_price": number,"form": string,"name": string,"rarity": string,"reference_price": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"floor_price": number,"form": string,"name": string,"rarity": string,"reference_price": number,"updated_at"?: string
                  }
                  Update: {
                    "card_id"?: string,"floor_price"?: number,"form"?: string,"name"?: string,"rarity"?: string,"reference_price"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "market_card_references_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"market_listings": {
                  Row: {
                    "auction_bid": number | null,"auction_bid_count": number,"auction_bidder_id": string | null,"auction_ends_at": string | null,"auction_final_price": number | null,"buyer_id": string | null,"buyout_price": number | null,"card_form": string,"card_id": string,"card_name": string,"copy_id": string,"created_at": string,"id": string,"kind": string,"premium_reference_price": number | null,"price": number,"rarity": Database["public"]['Enums']["card_rarity"],"request_id": string,"resolved_at": string | null,"seller_id": string,"seller_name": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auction_bid"?: number | null,"auction_bid_count"?: number,"auction_bidder_id"?: string | null,"auction_ends_at"?: string | null,"auction_final_price"?: number | null,"buyer_id"?: string | null,"buyout_price"?: number | null,"card_form"?: string,"card_id": string,"card_name": string,"copy_id": string,"created_at"?: string,"id"?: string,"kind"?: string,"premium_reference_price"?: number | null,"price": number,"rarity": Database["public"]['Enums']["card_rarity"],"request_id": string,"resolved_at"?: string | null,"seller_id": string,"seller_name": string,"status"?: string
                  }
                  Update: {
                    "auction_bid"?: number | null,"auction_bid_count"?: number,"auction_bidder_id"?: string | null,"auction_ends_at"?: string | null,"auction_final_price"?: number | null,"buyer_id"?: string | null,"buyout_price"?: number | null,"card_form"?: string,"card_id"?: string,"card_name"?: string,"copy_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"premium_reference_price"?: number | null,"price"?: number,"rarity"?: Database["public"]['Enums']["card_rarity"],"request_id"?: string,"resolved_at"?: string | null,"seller_id"?: string,"seller_name"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "market_listings_auction_bidder_id_fkey"
      columns: ["auction_bidder_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "market_listings_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    }
                  ]
                },"market_price_history": {
                  Row: {
                    "card_id": string,"form": string,"price": number,"price_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card_id": string,"form": string,"price": number,"price_date": string
                  }
                  Update: {
                    "card_id"?: string,"form"?: string,"price"?: number,"price_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "market_price_history_card_id_form_fkey"
      columns: ["card_id","form"]
isOneToOne: false
      referencedRelation: "market_card_references"
      referencedColumns: ["card_id","form"]
    }
                  ]
                },"player_usernames": {
                  Row: {
                    "created_at": string,"locked": boolean,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"locked"?: boolean,"user_id": string,"username": string
                  }
                  Update: {
                    "created_at"?: string,"locked"?: boolean,"user_id"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "player_usernames_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "achievement_claims": (string)[],"achievement_mythic": boolean,"achievement_transcendance": boolean,"achievement_unique_peak": number,"bonus_boosters": number,"boosters_opened_total": number,"boosters_stored": number,"coins": number,"cosmetics": NonNullable<Json>,"created_at": string,"daily_login_last_claim": string | null,"daily_login_streak": number,"id": string,"last_booster_at": string | null,"level": number,"mission_cards": number,"mission_claims": (string)[],"mission_opened": number,"mission_recycled": number,"mission_started_at": string,"mission_zenkai_opened": number,"recycled_total": number,"reward_packs": NonNullable<Json>,"stock_capacity": number,"stock_updated_at": string,"subscription_tier": string,"username": string,"xp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "achievement_claims"?: (string)[],"achievement_mythic"?: boolean,"achievement_transcendance"?: boolean,"achievement_unique_peak"?: number,"bonus_boosters"?: number,"boosters_opened_total"?: number,"boosters_stored"?: number,"coins"?: number,"cosmetics"?: NonNullable<Json>,"created_at"?: string,"daily_login_last_claim"?: string | null,"daily_login_streak"?: number,"id": string,"last_booster_at"?: string | null,"level"?: number,"mission_cards"?: number,"mission_claims"?: (string)[],"mission_opened"?: number,"mission_recycled"?: number,"mission_started_at"?: string,"mission_zenkai_opened"?: number,"recycled_total"?: number,"reward_packs"?: NonNullable<Json>,"stock_capacity"?: number,"stock_updated_at"?: string,"subscription_tier"?: string,"username": string,"xp"?: number
                  }
                  Update: {
                    "achievement_claims"?: (string)[],"achievement_mythic"?: boolean,"achievement_transcendance"?: boolean,"achievement_unique_peak"?: number,"bonus_boosters"?: number,"boosters_opened_total"?: number,"boosters_stored"?: number,"coins"?: number,"cosmetics"?: NonNullable<Json>,"created_at"?: string,"daily_login_last_claim"?: string | null,"daily_login_streak"?: number,"id"?: string,"last_booster_at"?: string | null,"level"?: number,"mission_cards"?: number,"mission_claims"?: (string)[],"mission_opened"?: number,"mission_recycled"?: number,"mission_started_at"?: string,"mission_zenkai_opened"?: number,"recycled_total"?: number,"reward_packs"?: NonNullable<Json>,"stock_capacity"?: number,"stock_updated_at"?: string,"subscription_tier"?: string,"username"?: string,"xp"?: number
                  }
                  Relationships: [

                  ]
                },"trade_offers": {
                  Row: {
                    "created_at": string,"id": string,"offered_cards": NonNullable<Json>,"offered_coins": number,"offered_copy_ids": (string)[],"receiver_id": string,"request_id": string,"requested_cards": NonNullable<Json>,"requested_coins": number,"requested_copy_ids": (string)[],"resolved_at": string | null,"sender_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"offered_cards": NonNullable<Json>,"offered_coins": number,"offered_copy_ids": (string)[],"receiver_id": string,"request_id": string,"requested_cards": NonNullable<Json>,"requested_coins": number,"requested_copy_ids": (string)[],"resolved_at"?: string | null,"sender_id": string,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"offered_cards"?: NonNullable<Json>,"offered_coins"?: number,"offered_copy_ids"?: (string)[],"receiver_id"?: string,"request_id"?: string,"requested_cards"?: NonNullable<Json>,"requested_coins"?: number,"requested_copy_ids"?: (string)[],"resolved_at"?: string | null,"sender_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trade_offers_receiver_id_fkey"
      columns: ["receiver_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trade_offers_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_cards": {
                  Row: {
                    "awaken_attempted": boolean,"card_id": string,"id": string,"obtained_at": string,"transcended": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "awaken_attempted"?: boolean,"card_id": string,"id"?: string,"obtained_at"?: string,"transcended"?: boolean,"user_id": string
                  }
                  Update: {
                    "awaken_attempted"?: boolean,"card_id"?: string,"id"?: string,"obtained_at"?: string,"transcended"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_cards_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_cards_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_trade_offer":
{ Args: { "_offer_id": string }; Returns: Json
                           },
"achievement_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"album_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"booster_shop_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"buy_boosters":
{ Args: { "_count": number,"_expected_total": number,"_request_id": string }; Returns: Json
                           },
"buy_market_listing":
{ Args: { "_expected_price": number,"_listing_id": string }; Returns: Json
                           },
"buyout_market_auction":
{ Args: { "_expected_price": number,"_listing_id": string,"_request_id": string }; Returns: Json
                           },
"cancel_market_auction":
{ Args: { "_listing_id": string }; Returns: Json
                           },
"cancel_market_listing":
{ Args: { "_listing_id": string }; Returns: Json
                           },
"claim_album":
{ Args: { "_series": string }; Returns: Json
                           },
"claim_all_albums":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"claim_all_missions":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"claim_browser_secret":
{ Args: { "_secret": string,"_sequence": (string)[] }; Returns: Json
                           },
"claim_daily_login":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"claim_mission":
{ Args: { "_mission": string }; Returns: Json
                           },
"claim_pending_zen":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"clear_game_notifications":
{ Args: { "_category"?: string }; Returns: number
                           },
"create_market_auction":
{ Args: { "_buyout_price": number,"_copy_id": string,"_duration_minutes": number,"_request_id": string,"_start_price": number }; Returns: Json
                           },
"create_market_listing":
{ Args: { "_copy_id": string,"_price": number,"_request_id": string,"_duration_minutes"?: number }; Returns: Json
                           },
"create_trade_offer":
{ Args: { "_offered_coins": number,"_offered_copy_ids": (string)[],"_receiver_id": string,"_request_id": string,"_requested_coins": number,"_requested_copy_ids": (string)[] }; Returns: Json
                           },
"decline_or_cancel_trade_offer":
{ Args: { "_offer_id": string }; Returns: Json
                           },
"event_shop_buy_card":
{ Args: { "_card_id": string,"_expected_price": number,"_request_id": string }; Returns: Json
                           },
"event_shop_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"beach_shop_state_v1": { Args: Record<PropertyKey, never>; Returns: Json },
"beach_shop_buy_card_v1": { Args: { "_card_id": string, "_expected_price": number, "_request_id": string }; Returns: Json },
"find_friend_player":
{ Args: { "_username": string }; Returns: {
              "id": string,"username": string
            }[]
                           },
advent_2026_state: { Args: Record<PropertyKey, never>; Returns: Json };
claim_advent_2026: { Args: { _day: number }; Returns: Json };
"game_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
list_card_wishlist: { Args: Record<PropertyKey, never>; Returns: Json };
set_card_wishlist: { Args: { _card_id: string; _wanted: boolean }; Returns: boolean };
get_friend_wishlist: { Args: { _friend_id: string }; Returns: Json };
"list_card_favorites":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"list_due_market_auctions":
{ Args: { "_limit"?: number }; Returns: Json
                           },
"list_friend_user_cards":
{ Args: { "_after"?: string,"_friend_id": string,"_limit"?: number }; Returns: {
              "card_id": string,"custom_transcendence": boolean,"id": string,"transcended": boolean
            }[]
                           },
"list_friendships":
{ Args: Record<PropertyKey, never>; Returns: {
              "addressee_id": string,"addressee_username": string,"created_at": string,"id": string,"requester_id": string,"requester_username": string,"status": string
            }[]
                           },
"list_game_notifications":
{ Args: { "_category"?: string }; Returns: Json
                           },
"list_market_listings":
{ Args: { "_limit"?: number,"_offset"?: number }; Returns: Json
                           },
"list_my_locked_market_copy_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"list_my_market_transactions":
{ Args: { "_limit"?: number,"_offset"?: number }; Returns: Json
                           },
"list_trade_offers":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mark_all_game_notifications_read":
{ Args: { "_category"?: string }; Returns: number
                           },
"mark_game_notification_read":
{ Args: { "_notification_id": string }; Returns: boolean
                           },
"open_boosters_ghost_ready": Database["public"]["Functions"]["open_boosters"];
"open_boosters_manga_ready": Database["public"]["Functions"]["open_boosters"];
"manga_catalogue_v6": { Args: Record<PropertyKey, never>; Returns: Json };
"manga_catalogue_chapters_v3": { Args: Record<PropertyKey, never>; Returns: Json };
"open_boosters_manga_awakening_v3": Database["public"]["Functions"]["open_boosters"];
"manga_catalogue_chapters_v2": { Args: Record<PropertyKey, never>; Returns: Json };
"open_boosters_manga_awakening_v2": Database["public"]["Functions"]["open_boosters"];
"manga_catalogue_chapters_v1": { Args: Record<PropertyKey, never>; Returns: Json };
"open_boosters_manga_chapters_v1": Database["public"]["Functions"]["open_boosters"];
"open_boosters_manga_slots_v1": Database["public"]["Functions"]["open_boosters"];
"open_boosters_manga_awakening_v1": Database["public"]["Functions"]["open_boosters"];
"open_boosters":
{ Args: { "_count": number,"_pack": string,"_request_id": string,"_reward"?: string,"_use_bonus"?: boolean }; Returns: Json
                           },
"pending_zen_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"place_market_bid":
{ Args: { "_amount": number,"_listing_id": string,"_request_id": string }; Returns: Json
                           },
"recycle_copies":
{ Args: { "_copy_ids": (string)[],"_expected_total": number,"_rarities"?: (Database["public"]['Enums']["card_rarity"])[] }; Returns: Json
                           },
"renaissance_state": { Args: Record<PropertyKey, never>; Returns: Json };
"renaissance_state_v3": { Args: Record<PropertyKey, never>; Returns: Json };
"renaissance_quote_v4": { Args: Record<PropertyKey, never>; Returns: Json };
"renaissance_quote_v5": { Args: Record<PropertyKey, never>; Returns: Json };
"renaissance_execute_v5": { Args: { _request_id: string; _rang: number; _quote_token: string }; Returns: Json };
"renaissance_profile_level_v5": { Args: Record<PropertyKey, never>; Returns: Json };
"recycle_quote":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"redeem_secret_seal": { Args: { _request_id: string }; Returns: Json };
"redeem_reward_seal": {
  Args: {
    _seal: string;
    _request_id: string;
  };
  Returns: Json;
};
"redeem_mythic_seal":
{ Args: { "_request_id": string }; Returns: Json
                           },
"remove_game_notification":
{ Args: { "_notification_id": string }; Returns: boolean
                           },
"acknowledge_secret_reveal":
{ Args: { "_secret": string }; Returns: boolean
                           },
"secret_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"set_card_favorite":
{ Args: { "_card_id": string,"_favorite": boolean }; Returns: boolean
                           },
"settle_market_auction":
{ Args: { "_listing_id": string }; Returns: Json
                           }
          }
          Enums: {
            "card_rarity": "commune"|"non_commune"|"rare"|"epique"|"legendaire"|"mythique"|"transcendance"|"duo"|"secrete"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "card_rarity": ["commune", "non_commune", "rare", "epique", "legendaire", "mythique", "transcendance", "duo", "secrete"]
          }
        }
} as const
