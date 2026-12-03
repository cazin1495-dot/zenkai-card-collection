import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "./cards";
import {
  addGuestCollectionCards,
  getGuestBalance,
  getGuestCollection,
} from "./guest-collection";
import {
  initializeGuestMarket,
  listGuestCopy,
  cancelGuestListing,
  getGuestMarket,
} from "./guest-market";
import { settleGuestMarketWithQuotes } from "./market-settlement";
import { marketQuotesOptions, type Quote } from "./market-quotes";

const now = Date.parse("2026-12-03T12:00:00Z");

const card: Card = {
  id: "c",
  name: "Alpha",
  title: "",
  description: "",
  rarity: "commune",
  sort_order: 0,
};

describe("ZENKAI - Reglement avec cotation actualisee", () => {
  let client: QueryClient;

  function seedQuote(
    price: number,
    calculatedAt: number,
    updatedAt = calculatedAt,
  ) {
    const quotes: Quote[] = [{
      card_id: card.id,
      form: "base",
      current_price: price,
      previous_price: 100,
      unique_owners: 0,
      circulating_copies: 0,
      calculated_at: new Date(calculatedAt).toISOString(),
      reference: {
        name: card.name,
        rarity: card.rarity,
        reference_price: 100,
      },
    }];

    client.setQueryData(
      marketQuotesOptions.queryKey,
      quotes,
      { updatedAt }
    );
  }

  beforeEach(() => {
    localStorage.clear();

    client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.spyOn(client, "fetchQuery")
      .mockRejectedValue(new Error("Supabase indisponible"));

    initializeGuestMarket([card], now);

    addGuestCollectionCards([
      { userCardId: "copy", card },
    ]);
  });

  afterEach(() => {
    client.clear();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("bloque une vente apres une baisse de cote", () => {
    const original = getGuestCollection()[0];

    const listing = listGuestCopy(
      "copy", card, "fixed",
      100, 60, now, null, [card], 100
    );

    seedQuote(90, now + 30_000);

    settleGuestMarketWithQuotes(client, now + 30_000);

    expect(getGuestBalance()).toBe(500);

    cancelGuestListing(listing.id, now + 30_001);

    expect(getGuestCollection()[0]).toEqual(original);
  });

  it("autorise une vente restant sous la cote actuelle", () => {
    listGuestCopy(
      "copy", card, "fixed",
      80, 60, now, null, [card], 100
    );

    seedQuote(90, now + 30_000);

    settleGuestMarketWithQuotes(client, now + 30_000);
    settleGuestMarketWithQuotes(client, now + 30_001);

    expect(getGuestBalance()).toBe(580);
    expect(getGuestCollection()).toHaveLength(0);
  });

  it("suspend puis reprend une vente sans cote disponible", () => {
    listGuestCopy(
      "copy", card, "fixed",
      80, 60, now, null, [card], 100
    );

    expect(
      settleGuestMarketWithQuotes(client, now + 30_000)
    ).toBeNull();

    expect(getGuestBalance()).toBe(500);
    expect(client.fetchQuery).toHaveBeenCalledTimes(1);

    seedQuote(90, now + 31_000);

    settleGuestMarketWithQuotes(client, now + 31_000);

    expect(getGuestBalance()).toBe(580);
  });

  it("refuse un cache expire", () => {
    listGuestCopy(
      "copy", card, "fixed",
      80, 60, now, null, [card], 100
    );

    seedQuote(100, now);

    settleGuestMarketWithQuotes(client, now + 60_001);

    expect(getGuestBalance()).toBe(500);
    expect(client.fetchQuery).toHaveBeenCalledTimes(1);
  });

  it("refuse la cote de la veille apres minuit a Paris", () => {
    const midnight = Date.parse("2026-12-03T23:00:00Z");

    listGuestCopy(
      "copy", card, "fixed",
      80, 60, midnight - 30_000, null, [card], 100
    );

    seedQuote(100, midnight - 10_000);

    settleGuestMarketWithQuotes(client, midnight);

    expect(getGuestBalance()).toBe(500);

    seedQuote(90, midnight + 1000);

    settleGuestMarketWithQuotes(client, midnight + 1000);

    expect(getGuestBalance()).toBe(580);
  });

  it("honore une enchere engagee avant une baisse de cote", () => {
    const listing = listGuestCopy(
      "copy", card, "auction",
      80, 60, now, null, [card], 100
    );

    seedQuote(100, now + 30_000);

    settleGuestMarketWithQuotes(client, now + 30_000);

    expect(getGuestMarket().listings.find(
      item => item.id === listing.id
    )?.bid).toBe(80);

    seedQuote(70, listing.endAt!);

    settleGuestMarketWithQuotes(client, listing.endAt!);
    settleGuestMarketWithQuotes(client, listing.endAt! + 1);

    expect(getGuestBalance()).toBe(580);
    expect(getGuestCollection()).toHaveLength(0);
  });

  it("restitue une enchere expiree sans offre ni cote", () => {
    const original = getGuestCollection()[0];

    const listing = listGuestCopy(
      "copy", card, "auction",
      80, 60, now, null, [card], 100
    );

    settleGuestMarketWithQuotes(client, listing.endAt!);

    expect(getGuestBalance()).toBe(500);
    expect(getGuestCollection()[0]).toEqual(original);
  });

  it("bloque un achat immediat devenu trop cher", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);

    const listing = listGuestCopy(
      "copy", card, "auction",
      50, 60, now, 100, [card], 100
    );

    seedQuote(80, now + 30_000);

    settleGuestMarketWithQuotes(client, now + 30_000);

    expect(getGuestBalance()).toBe(500);

    expect(getGuestMarket().listings.find(
      item => item.id === listing.id
    )?.bid).toBe(50);

    settleGuestMarketWithQuotes(client, listing.endAt!);

    expect(getGuestBalance()).toBe(550);
  });
});
