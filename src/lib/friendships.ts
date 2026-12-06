import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { z } from "zod";
import { cardArt } from "./cards";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types.beta2";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
  created_at: string;
  requester_username: string;
  addressee_username: string;
  other_avatar_url?: string | null;
};

type FriendshipDatabase = Database & {
  public: {
    Functions: {
      list_friendships_with_avatars: {
        Args: Record<PropertyKey, never>;
        Returns: Array<Friendship & {
          other_avatar_url: string | null;
          other_avatar_card_id: string | null;
          other_avatar_transcended: boolean;
        }>;
      };
    };
  };
};

const friendshipSchema = z.object({
  id: z.string(),
  requester_id: z.string(),
  addressee_id: z.string(),
  status: z.enum(["pending", "accepted"]),
  created_at: z.string(),
  requester_username: z.string(),
  addressee_username: z.string(),
  other_avatar_url: z.string().nullable().optional(),
  other_avatar_card_id: z.string().nullable().optional(),
  other_avatar_transcended: z.boolean().optional(),
});

const playerSchema = z.object({
  id: z.string(),
  username: z.string(),
});

async function beta2FriendClient(userId: string) {
  const client = getBeta2Client();
  const { data, error } = await client.auth.getSession();

  if (error || data.session?.user.id !== userId) {
    throw new Error("Session joueur indisponible.");
  }

  return client;
}

export const friendshipsKey = (userId: string) => ["friendships", userId] as const;
export const friendshipsQuery = (userId: string) => queryOptions({
  queryKey: friendshipsKey(userId),
  queryFn: async (): Promise<Friendship[]> => {
    if (import.meta.env.MODE === "beta2") {
      const client = await beta2FriendClient(userId);
      const avatarClient = client as unknown as
        SupabaseClient<FriendshipDatabase>;

      const { data, error } = await avatarClient.rpc(
        "list_friendships_with_avatars"
      );
      if (error) throw error;

      return z.array(friendshipSchema).parse(data ?? []).map(row => ({
        ...row,
        other_avatar_url: row.other_avatar_card_id
          ? cardArt(
              {
                id: row.other_avatar_card_id,
                image_url: row.other_avatar_url ?? "",
              },
              row.other_avatar_transcended === true,
            ) || null
          : row.other_avatar_url ?? null,
      }));
    }

    const { data, error } = await supabase.rpc("list_friendships");
    if (error) throw error;
    return (data ?? []).filter((row): row is Friendship => row.status === "pending" || row.status === "accepted");
  },
  staleTime: 5_000,
});

export function splitFriendships(rows: Friendship[], userId: string) {
  const own = rows.filter(row => row.requester_id === userId || row.addressee_id === userId);
  return {
    received: own.filter(row => row.status === "pending" && row.addressee_id === userId),
    sent: own.filter(row => row.status === "pending" && row.requester_id === userId),
    accepted: own.filter(row => row.status === "accepted"),
  };
}

export async function sendFriendRequest(userId: string, username: string) {
  if (import.meta.env.MODE === "beta2") {
    const client = await beta2FriendClient(userId);
    const { data, error } = await client.rpc(
      "find_friend_player",
      { _username: username.trim() }
    );

    if (error) throw error;

    const players = z.array(playerSchema).parse(data ?? []);
    const player = players[0];

    if (!player) throw new Error("Aucun joueur trouvé avec ce pseudo.");
    if (players.length !== 1) throw new Error("Pseudo non unique.");
    if (player.id === userId) throw new Error("Tu ne peux pas t’ajouter toi-même.");

    const result = await client.from("friendships").insert({
      requester_id: userId,
      addressee_id: player.id,
      status: "pending",
    });

    if (result.error) {
      if (result.error.code === "23505") {
        throw new Error("Une demande ou une amitié existe déjà.");
      }
      throw result.error;
    }

    return player;
  }

  const { data, error } = await supabase.rpc("find_friend_player", { _username: username.trim() });
  if (error) throw error;
  if (!data?.length) throw new Error("Aucun joueur trouvé avec ce pseudo.");
  if (data.length > 1) throw new Error("Plusieurs joueurs portent ce pseudo. Demande un pseudo unique à ton ami.");
  const player = data[0];
  if (!player) throw new Error("Joueur introuvable.");
  if (player.id === userId) throw new Error("Tu ne peux pas t’ajouter toi-même.");
  const result = await supabase.from("friendships").insert({ requester_id: userId, addressee_id: player.id, status: "pending" });
  if (result.error) {
    if (result.error.code === "23505") throw new Error("Une demande ou une amitié existe déjà avec ce joueur. Vérifie les demandes reçues.");
    throw result.error;
  }
  return player;
}

export async function acceptFriendRequest(id: string, userId: string) {
  if (import.meta.env.MODE === "beta2") {
    const client = await beta2FriendClient(userId);

    const { data, error } = await client.from("friendships")
      .update({ status: "accepted" })
      .eq("id", id)
      .eq("addressee_id", userId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Cette demande n’est plus disponible.");
    return;
  }

  const { data, error } = await supabase.from("friendships").update({ status: "accepted" }).eq("id", id).eq("addressee_id", userId).eq("status", "pending").select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Cette demande n’est plus disponible.");
}

export async function removeFriendship(id: string) {
  if (import.meta.env.MODE === "beta2") {
    const { data, error } = await getBeta2Client()
      .from("friendships")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Cette amitié n’est plus disponible.");
    return;
  }

  const { data, error } = await supabase.from("friendships").delete().eq("id", id).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Cette demande ou amitié n’est plus disponible.");
}

export async function cancelBeta2FriendRequest(
  id: string,
  userId: string,
) {
  const client = await beta2FriendClient(userId);

  const { data, error } = await client
    .from("friendships")
    .delete()
    .eq("id", id)
    .eq("requester_id", userId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error("Cette demande n’est plus disponible.");
  }
}
