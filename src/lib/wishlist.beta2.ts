import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

const userIdSchema = z.string().uuid();
const cardIdSchema = z.string().min(1).refine(
  (id) => id.trim() === id,
  "Identifiant de carte invalide."
);

const wishlistSchema = z.array(cardIdSchema).refine(
  (ids) => new Set(ids).size === ids.length,
  "Liste d'envies contenant des doublons."
);

async function authenticatedClient(userId: string) {
  userIdSchema.parse(userId);

  const client = getBeta2Client();
  const { data, error } = await client.auth.getSession();

  if (error || data.session?.user.id !== userId) {
    throw new Error("Session indisponible.");
  }

  return client;
}

export const wishlistKey = (userId: string) =>
  ["beta2-wishlist", userId] as const;

export const friendWishlistKey = (
  viewerId: string,
  friendId: string
) => ["beta2-friend-wishlist", viewerId, friendId] as const;

export async function listCardWishlist(userId: string) {
  const client = await authenticatedClient(userId);

  const { data, error } = await client.rpc(
    "list_card_wishlist"
  );

  if (error) throw error;

  return wishlistSchema.parse(data);
}

export async function setCardWishlist(
  userId: string,
  cardId: string,
  wanted: boolean
) {
  cardIdSchema.parse(cardId);
  z.boolean().parse(wanted);

  const client = await authenticatedClient(userId);

  const { data, error } = await client.rpc(
    "set_card_wishlist",
    {
      _card_id: cardId,
      _wanted: wanted,
    }
  );

  if (error) throw error;

  const result = z.boolean().parse(data);

  if (result !== wanted) {
    throw new Error("Modification non confirmee.");
  }

  return result;
}

export async function getFriendWishlist(
  viewerId: string,
  friendId: string
) {
  userIdSchema.parse(friendId);

  if (viewerId === friendId) {
    throw new Error("Liste d'ami invalide.");
  }

  const client = await authenticatedClient(viewerId);

  const { data, error } = await client.rpc(
    "get_friend_wishlist",
    {
      _friend_id: friendId,
    }
  );

  if (error) throw error;

  return wishlistSchema.parse(data);
}

export function wishlistQuery(userId: string) {
  return queryOptions({
    queryKey: wishlistKey(userId),
    queryFn: () => listCardWishlist(userId),
    enabled: !!userId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
  });
}

export function friendWishlistQuery(
  viewerId: string,
  friendId: string
) {
  return queryOptions({
    queryKey: friendWishlistKey(viewerId, friendId),
    queryFn: () => getFriendWishlist(viewerId, friendId),
    enabled: !!viewerId && !!friendId && viewerId !== friendId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
  });
}