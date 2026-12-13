import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";

type TradeArgs = Database["public"]["Functions"]["create_trade_offer"]["Args"];
type TradePayload = Omit<TradeArgs, "_request_id">;

const copySchema = z.object({
  id: z.string().uuid(),
  card_id: z.string(),
  transcended: z.boolean(),
  custom_transcendence: z.boolean(),
});

const snapshotSchema = z.object({
  id: z.string().optional(),
  copy_id: z.string().optional(),
  card_id: z.string(),
  rarity: z.string().optional(),
  transcended: z.boolean().optional(),
  custom_transcendence: z.boolean().optional(),
});

const offerSchema = z.object({
  id: z.string().uuid(),
  sender_id: z.string(),
  receiver_id: z.string(),
  sender_username: z.string(),
  receiver_username: z.string(),
  status: z.string(),
  offered_coins: z.number().int().nonnegative(),
  requested_coins: z.number().int().nonnegative(),
  offered_cards: z.array(snapshotSchema),
  requested_cards: z.array(snapshotSchema),
});

export async function readBeta2TradeOffers() {
  const { data, error } = await getBeta2Client()
    .rpc("list_trade_offers");

  if (error) throw error;

  return z.array(offerSchema).parse(data ?? []);
}

export async function readBeta2FriendCopies(friendId: string) {
  const rows: z.infer<typeof copySchema>[] = [];
  const ids = new Set<string>();
  let cursor: string | undefined;

  while (true) {
    const { data, error } = await getBeta2Client()
      .rpc("list_friend_user_cards", {
        _friend_id: friendId,
        _limit: 100,
        ...(cursor ? { _after: cursor } : {}),
      });

    if (error) throw error;

    const page = z.array(copySchema).parse(data ?? []);
    if (!page.length) break;

    for (const copy of page) {
      if (ids.has(copy.id)) {
        throw new Error("Pagination des échanges invalide.");
      }

      ids.add(copy.id);
      rows.push(copy);
    }

    cursor = page.at(-1)?.id;

    if (page.length < 100) break;
  }

  return rows;
}

export async function sendBeta2Trade(
  userId: string,
  payload: TradePayload,
) {
  const client = getBeta2Client();
  const { data, error } = await client.auth.getSession();

  if (error || data.session?.user.id !== userId) {
    throw new Error("Session indisponible.");
  }

  const args = {
    ...payload,
    _offered_copy_ids: [...payload._offered_copy_ids].sort(),
    _requested_copy_ids: [...payload._requested_copy_ids].sort(),
  };

  const fingerprint = JSON.stringify(args);
  const key = `zenkai:beta2:pending-trade:${userId}`;
  const saved = localStorage.getItem(key);

  const pending = saved
    ? z.object({
        fingerprint: z.string(),
        requestId: z.string().uuid(),
      }).parse(JSON.parse(saved))
    : {
        fingerprint,
        requestId: crypto.randomUUID(),
      };

  if (pending.fingerprint !== fingerprint) {
    throw new Error(
      "Une proposition reste à confirmer. Relance la même proposition."
    );
  }

  localStorage.setItem(key, JSON.stringify(pending));

  const result = await client.rpc("create_trade_offer", {
    ...args,
    _request_id: pending.requestId,
  });

  if (result.error) {
    if (
      !saved &&
      ["P0001", "22023"].includes(result.error.code)
    ) {
      localStorage.removeItem(key);
    }

    throw result.error;
  }

  localStorage.removeItem(key);
  return result.data;
}

export async function acceptBeta2Trade(id: string) {
  const { error } = await getBeta2Client()
    .rpc("accept_trade_offer", { _offer_id: id });

  if (error) throw error;
}

export async function cancelBeta2Trade(id: string) {
  const { error } = await getBeta2Client()
    .rpc("decline_or_cancel_trade_offer", { _offer_id: id });

  if (error) throw error;
}
