import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";
import { customBannerSchema } from "./profile-banner";

type Json = Database["public"]["Functions"]["game_state"]["Returns"];

type ProfileDatabase = Database & {
  public: {
    Tables: {
      player_profile_settings: {
        Row: {
          user_id: string;
          settings: Json;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          settings: Json;
          updated_at?: string;
        };
        Update: {
          settings?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      profile_extras_state: { Args: Record<PropertyKey, never>; Returns: Json };
      save_player_profile_settings_v2: { Args: { _settings: Json }; Returns: Json };
      save_player_profile_settings: {
        Args: { _settings: Json };
        Returns: Json;
      };
    };
  };
};

function profileClient() {
  return getBeta2Client() as unknown as
    SupabaseClient<ProfileDatabase>;
}

export const profileSettingsSchema = z.object({
  bio: z.string().max(160),
  avatarCardId: z.string().min(1).nullable(),
  avatarFrame: z.enum([
    "steel", "solar", "imperial", "rainbow",
  ]),
  showcaseCardIds: z.array(
    z.string().min(1).nullable()
  ).min(8).max(12),
  equippedCosmetics: z.object({
    frame: z.string().optional(),
    aura: z.string().optional(),
    crown: z.string().optional(),
    banner: z.string().optional(),
  }).strict(),
  customBanner: customBannerSchema.nullable(),
  equippedTitle: z.string().min(1).optional(),
  banner: z.enum(["solar","imperial","cosmic"]).optional(),
}).strict();

export type ProfileSettings =
  z.infer<typeof profileSettingsSchema>;

export function defaultProfileSettings(): ProfileSettings {
  return {
    bio: "",
    avatarCardId: null,
    avatarFrame: "steel",
    showcaseCardIds: Array.from(
      { length: 8 }, () => null
    ),
    equippedCosmetics: {},
    customBanner: null,
  };
}

export const profileSettingsKey = (userId: string) =>
  ["beta2-profile-settings", userId] as const;

export const profileSettingsQuery = (userId: string) =>
  queryOptions({
    queryKey: profileSettingsKey(userId),
    queryFn: async () => {
      const { data, error } = await profileClient()
        .from("player_profile_settings")
        .select("settings")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;

      const base = data ? profileSettingsSchema.parse(data.settings) : defaultProfileSettings();
      const extra = await profileClient().rpc("profile_extras_state");
      if(extra.error) throw extra.error;
      return profileSettingsSchema.parse({...base,...z.object({equippedTitle:z.string(),banner:z.enum(["solar","imperial","cosmic"])}).parse(extra.data)});
    },
  });

export async function saveBeta2Profile(
  userId: string,
  settings: ProfileSettings,
) {
  const client = profileClient();

  const { data: session, error: sessionError } =
    await client.auth.getSession();

  if (
    sessionError ||
    session.session?.user.id !== userId
  ) {
    throw new Error("Session indisponible.");
  }

  const payload = profileSettingsSchema.parse(settings);
  const json: Json = JSON.parse(JSON.stringify(payload));

  const { data, error } = await client.rpc(
    payload.equippedTitle !== undefined && payload.banner !== undefined ? "save_player_profile_settings_v2" : "save_player_profile_settings",
    { _settings: json }
  );

  if (error) throw error;

  return profileSettingsSchema.parse(data);
}
