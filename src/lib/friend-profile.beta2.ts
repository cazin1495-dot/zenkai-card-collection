import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";
import { customBannerSchema } from "./profile-banner";

type Json = Database["public"]["Functions"]["game_state"]["Returns"];

type FriendProfileDatabase = Database & {
  public: {
    Functions: {
      get_friend_profile: {
        Args: { _friend_id: string };
        Returns: Json;
      };
      get_friend_profile_v5: {
        Args: { _friend_id: string };
        Returns: Json;
      };
    };
  };
};

export const friendProfileSchema = z.object({
  user_id: z.string().uuid(),
  username: z.string(),
  level: z.number().int().min(1).max(350),
  effective_level: z.number().int().min(1).max(350),
  bio: z.string().max(160),
  avatar_url: z.string().nullable(),
  avatar_card_id: z.string().nullable(),
  avatar_transcended: z.boolean(),
  avatar_frame: z.enum([
    "steel", "solar", "imperial", "rainbow",
  ]),
  equipped_title: z.string(),
  banner: z.enum(["solar", "imperial", "cosmic"]),
  equipped_cosmetics: z.object({
    frame: z.string().optional(),
    aura: z.string().optional(),
    crown: z.string().optional(),
    banner: z.string().optional(),
  }).strict(),
  custom_banner: customBannerSchema.nullable(),
  showcase: z.array(
    z.object({
      card_id: z.string(),
      transcended: z.boolean(),
    }).strict().nullable()
  ).max(12),
  collection_count: z.number().int().nonnegative(),
}).strict().refine(profile => profile.effective_level === profile.level || profile.effective_level === 350, {
  message: "Niveau d'apparence incorrect.",
});

export type FriendProfile =
  z.infer<typeof friendProfileSchema>;

export const friendProfileQuery = (
  viewerId: string,
  friendId: string,
) => queryOptions({
  queryKey: [
    "beta2-friend-profile",
    viewerId,
    friendId,
  ] as const,

  queryFn: async () => {
    const client = getBeta2Client() as unknown as
      SupabaseClient<FriendProfileDatabase>;

    const { data: session, error: sessionError } =
      await client.auth.getSession();

    if (
      sessionError ||
      !viewerId ||
      session.session?.user.id !== viewerId
    ) {
      throw new Error("Session indisponible.");
    }

    const { data, error } = await client.rpc(
      "get_friend_profile_v5",
      { _friend_id: z.string().uuid().parse(friendId) }
    );

    if (error) throw error;

    const after = await client.auth.getSession();
    if (after.error || after.data.session?.user.id !== viewerId) {
      throw new Error("Session indisponible.");
    }

    const profile = friendProfileSchema.parse(data);

    if (profile.user_id !== friendId) {
      throw new Error("Profil incorrect.");
    }

    return profile;
  },

  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: true,
  refetchInterval: 60_000,
});
