import type { QueryClient } from "@tanstack/react-query";
import {
  getGuestMarket,
  settleGuestMarket,
  type MarketListing,
} from "./guest-market";
import {
  marketQuotesOptions,
  type Quote,
} from "./market-quotes";

const MAX_CACHE_AGE = 60_000;
const RETRY_DELAY = 30_000;

const parisDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function listingQuoteKey(item: MarketListing): string {
  const form =
    item.copy?.customTranscendance
      ? "exclusive"
      : item.copy?.transcended
        ? "awakened"
        : item.rarity === "transcendance"
          ? "exclusive"
          : "base";

  return item.cardId + ":" + form;
}

export function settleGuestMarketWithQuotes(
  client: QueryClient,
  now = Date.now(),
): string[] | null {
  const listings = getGuestMarket().listings;

  const state = client.getQueryState<Quote[]>(
    marketQuotesOptions.queryKey
  );

  const fresh = state?.status === "success" &&
    !state.isInvalidated &&
    now - state.dataUpdatedAt < MAX_CACHE_AGE;

  const quotes = new Map(
    (fresh ? state.data ?? [] : []).map(
      q => [q.card_id + ":" + q.form, q]
    )
  );

  const today = parisDate.format(now);

  const resolveQuote = (item: MarketListing): number | null => {
    const quote = quotes.get(listingQuoteKey(item));

    if (!quote) return null;

    const calculatedAt = Date.parse(quote.calculated_at);

    if (!Number.isFinite(calculatedAt) ||
        parisDate.format(calculatedAt) !== today) {
      return null;
    }

    return quote.current_price;
  };

  const npcDue = (item: MarketListing) =>
    item.seller === "guest" &&
    item.npcAt !== null &&
    now >= item.npcAt;

  const needsQuote = listings.some(item =>
    npcDue(item) &&
    item.npcPriceCeiling != null &&
    item.price <= item.npcPriceCeiling
  );

  if (needsQuote && !fresh) {
    const retryAllowed =
      !state?.errorUpdatedAt ||
      now - state.errorUpdatedAt >= RETRY_DELAY;

    if (state?.fetchStatus !== "fetching" && retryAllowed) {
      void client.fetchQuery({
        ...marketQuotesOptions,
        staleTime: 0,
        retry: false,
      }).catch(() => undefined);
    }
  }

  const actionable = listings.some(item =>
    (item.endAt !== null && now >= item.endAt) ||
    (item.rivalAt !== null && now >= item.rivalAt) ||
    (item.rarity === "transcendance" &&
      (item.seller === "npc" ||
        item.premiumReferencePrice === undefined)) ||
    (npcDue(item) &&
      (item.npcPriceCeiling == null ||
        item.price > item.npcPriceCeiling ||
        resolveQuote(item) !== null))
  );

  if (!actionable) return null;

  return settleGuestMarket(now, resolveQuote);
}
