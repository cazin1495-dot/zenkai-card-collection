import { beforeEach, describe, expect, it } from "vitest";
import { notifyFavoriteListings } from "./favorite-market-alerts";
import { readNotifications, clearNotifications } from "./notifications";
import type { MarketListing } from "./guest-market";

const listing: MarketListing = {
  id: "listing-1", seller: "npc", sellerName: "Marchand",
  kind: "fixed", cardId: "goku", cardName: "Son Goku",
  rarity: "mythique", copy: null, price: 2500,
  endAt: null, npcAt: null, bid: null, bidder: null,
  bidCount: 0, bidderName: null, rivalAt: null, buyoutPrice: null,
};

describe("favorite market alerts", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("zenkai:favorite-cards", '["goku"]');
  });

  it("notifies a favorite with its exact price", () => {
    notifyFavoriteListings("guest", [listing]);
    expect(readNotifications("guest")).toHaveLength(1);
    expect(readNotifications("guest")[0]?.message).toContain(
      `Son Goku — Mythique — Prix : ${(2500).toLocaleString("fr-FR")} Zen`
    );
  });

  it("prevents duplicates even after clearing notifications", () => {
    notifyFavoriteListings("guest", [listing]);
    notifyFavoriteListings("guest", [listing]);
    expect(readNotifications("guest")).toHaveLength(1);
    clearNotifications("guest");
    notifyFavoriteListings("guest", [listing]);
    expect(readNotifications("guest")).toEqual([]);
  });
});

describe("favorite alert safeguards", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("zenkai:favorite-cards", '["goku"]');
  });

  it("ignores own listings and non-favorites", () => {
    notifyFavoriteListings("guest", [
      { ...listing, seller: "guest" },
      { ...listing, cardId: "vegeta" },
    ]);
    expect(readNotifications("guest")).toEqual([]);
  });

  it("notifies each distinct listing", () => {
    notifyFavoriteListings("guest", [
      listing, { ...listing, id: "listing-2" },
    ]);
    expect(readNotifications("guest")).toHaveLength(2);
  });

  it("displays the current auction price", () => {
    notifyFavoriteListings("guest", [
      { ...listing, kind: "auction", bid: 750, endAt: 2000 },
    ], 1000);
    expect(readNotifications("guest")[0]).toMatchObject({
      message: expect.stringContaining("Enchère actuelle : 750 Zen"),
      destination: "/market#encheres",
    });
  });

  it("ignores expired auctions", () => {
    notifyFavoriteListings("guest", [
      { ...listing, kind: "auction", endAt: 1000 },
    ], 2000);
    expect(readNotifications("guest")).toEqual([]);
  });

  it("isolates alert history between accounts", () => {
    notifyFavoriteListings("account:alice", [listing]);
    notifyFavoriteListings("account:bob", [listing]);
    expect(readNotifications("account:alice")).toHaveLength(1);
    expect(readNotifications("account:bob")).toHaveLength(1);
  });
});
