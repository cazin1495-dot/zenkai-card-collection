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

export function useMarketLockedCopies(
  userId: string,
  enabled: boolean
) {
  return useQuery({
    queryKey: ["beta2-market", "locked-copies", userId],
    queryFn: () => readLockedMarketCopyIds(userId),
    enabled: enabled && !!userId,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
  });
}
