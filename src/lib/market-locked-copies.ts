import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { useQuery } from "@tanstack/react-query";
import {
  MARKET_PAGE_SIZE,
  readBeta2Market,
  type Beta2Listing,
} from "./market.beta2";

type MarketRow = Pick<
  Beta2Listing,
  "id" | "copy_id" | "seller_id" | "status"
>;

export async function readLockedMarketCopyIds(
  userId: string,
  readPage: (page: number) => Promise<readonly MarketRow[]> =
    page => readBeta2Market(page, true),
): Promise<Set<string>> {
  const locked = new Set<string>();
  const seen = new Set<string>();

  for (let page = 0; ; page++) {
    const rows = await readPage(page);

    for (const row of rows) {
      if (seen.has(row.id)) {
        throw new Error("Historique du marche instable.");
      }

      seen.add(row.id);

      if (row.seller_id === userId && row.status === "active") {
        locked.add(row.copy_id);
      }
    }

    if (rows.length < MARKET_PAGE_SIZE) break;
  }

  return locked;
}

export async function readMyLockedMarketCopyIds(userId: string): Promise<Set<string>> {
  const client = getBeta2Client();
  const current = await client.auth.getSession();
  if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
  const result = await client.rpc("list_my_locked_market_copy_ids");
  if (result.error) throw result.error;
  return new Set(z.array(z.string().uuid()).parse(result.data));
}

export function useMarketLockedCopies(
  userId: string,
  enabled: boolean,
  poll = true
) {
  return useQuery({
    queryKey: ["beta2-market", "locked-copies", userId],
    queryFn: () => readMyLockedMarketCopyIds(userId),
    enabled: enabled && !!userId,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: poll ? 10000 : false,
  });
}
