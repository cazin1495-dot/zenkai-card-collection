import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";

const zen = z.number().int().nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const listingSchema = z.object({
  id: z.string().uuid(),
  seller_id: z.string().uuid(),
  seller_name: z.string(),
  card_id: z.string(),
  card_name: z.string(),
  copy_id: z.string(),
  created_at: z.string(),
  rarity: z.enum(["commune", "non_commune", "rare", "epique", "legendaire", "mythique", "transcendance", "duo"]),
  auction_bid_count: zen,
  buyer_id: z.string().nullable().optional(),
  auction_bidder_id: z.string().nullable().optional(),
  card_form: z.enum(["base", "exclusive", "awakened"]),
  price: zen.min(1),
  status: z.enum(["active", "sold", "cancelled"]),
  kind: z.enum(["fixed", "auction"]),
  auction_ends_at: z.string().nullable(),
  expires_at: z.string().nullable().optional(),
  auction_bid: zen.nullable(),
  buyout_price: zen.nullable(),
  auction_final_price: zen.nullable(),
  is_highest_bidder: z.boolean().optional(),
});

export type Beta2Listing = z.infer<typeof listingSchema>;

export const MARKET_PAGE_SIZE = 50;

export function parseBeta2Market(value: unknown) {
  const rows = z.array(listingSchema).parse(value);

  if (new Set(rows.map(row => row.id)).size !== rows.length) {
    throw new Error("Annonces dupliquees.");
  }

  return rows;
}

export async function readBeta2Market(
  page: number,
  history = false,
) {
  const client = getBeta2Client();

  const args = {
    _limit: MARKET_PAGE_SIZE,
    _offset: page * MARKET_PAGE_SIZE,
  };

  const result = history
    ? await client.rpc("list_my_market_transactions", args)
    : await client.rpc("list_market_listings", args);

  if (result.error) throw result.error;

  return parseBeta2Market(result.data);
}

type Response = {
  data: unknown;
  error: { code: string; message: string } | null;
};

async function marketRequest(
  userId: string,
  action: string,
  payload: object,
  execute: (requestId: string) => PromiseLike<Response>,
) {
  const key = "zenkai:beta2:market-request:" +
    userId + ":" + action + ":" + JSON.stringify(payload);

  const saved = localStorage.getItem(key);

  const requestId = saved
    ? z.string().uuid().parse(saved)
    : crypto.randomUUID();

  localStorage.setItem(key, requestId);

  const result = await execute(requestId);

  if (result.error) {
    if (!saved && ["P0001", "22023"].includes(result.error.code)) {
      localStorage.removeItem(key);
    }

    throw result.error;
  }

  localStorage.removeItem(key);

  return result.data;
}

export async function publishBeta2Sale(
  userId: string,
  copyId: string,
  price: number,
  duration: number = 1440,
) {
  if (![60, 360, 720, 1440, 2880].includes(duration)) throw new Error("Duree invalide.");
  const payload = {
    _duration_minutes: duration,
    _copy_id: copyId,
    _price: zen.min(1).parse(price),
  };

  return marketRequest(userId, "sale", payload, requestId =>
    getBeta2Client().rpc("create_market_listing", {
      ...payload,
      _request_id: requestId,
    })
  );
}

export async function publishBeta2Auction(
  userId: string,
  copyId: string,
  price: number,
  duration: number,
  buyout: number | null,
) {
  const payload = {
    _copy_id: copyId,
    _start_price: zen.min(1).parse(price),
    _duration_minutes: duration,
    _buyout_price: buyout,
  };

  if (![60, 360, 720, 1440, 2880].includes(duration)) {
    throw new Error("Duree invalide.");
  }

  if (buyout !== null && (
    !Number.isSafeInteger(buyout) || buyout <= price
  )) {
    throw new Error("Prix immediat invalide.");
  }

  type Args = Database["public"]["Functions"]["create_market_auction"]["Args"];

  return marketRequest(userId, "auction", payload, requestId =>
    getBeta2Client().rpc("create_market_auction", {
      ...payload,
      _request_id: requestId,
    } as Args)
  );
}

export async function buyBeta2Listing(listing: Beta2Listing) {
  const { error } = await getBeta2Client()
    .rpc("buy_market_listing", {
      _listing_id: listing.id,
      _expected_price: listing.price,
    });

  if (error) throw error;
}

export async function bidBeta2Listing(
  userId: string,
  listingId: string,
  amount: number,
) {
  const payload = {
    _listing_id: listingId,
    _amount: zen.min(1).parse(amount),
  };

  return marketRequest(userId, "bid", payload, requestId =>
    getBeta2Client().rpc("place_market_bid", {
      ...payload,
      _request_id: requestId,
    })
  );
}

export async function buyoutBeta2Auction(
  userId: string,
  listing: Beta2Listing,
) {
  const payload = {
    _listing_id: listing.id,
    _expected_price: zen.min(1).parse(listing.buyout_price),
  };

  return marketRequest(userId, "buyout", payload, requestId =>
    getBeta2Client().rpc("buyout_market_auction", {
      ...payload,
      _request_id: requestId,
    })
  );
}

export async function cancelBeta2Listing(listing: Beta2Listing) {
  const client = getBeta2Client();

  const result = listing.kind === "auction"
    ? await client.rpc("cancel_market_auction", {
        _listing_id: listing.id,
      })
    : await client.rpc("cancel_market_listing", {
        _listing_id: listing.id,
      });

  if (result.error) throw result.error;
}
