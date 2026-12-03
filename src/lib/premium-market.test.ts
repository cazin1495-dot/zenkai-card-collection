import { beforeEach, describe, expect, it } from "vitest";
import type { Card } from "./cards";
import { DUO_CARDS } from "./duo-cards";
import {
  addGuestCollectionCards,
  getGuestCollection,
  getGuestState,
} from "./guest-collection";
import {
  initializeGuestMarket,
  listGuestCopy,
  cancelGuestListing,
  getGuestMarket,
  settleGuestMarket,
} from "./guest-market";

const now = 1800000000000;

const goku: Card = {
  id: "al-246",
  name: "Son Goku",
  title: "",
  description: "",
  rarity: "mythique",
  sort_order: 0,
  popularity: 70000,
};

const vegeta: Card = {
  ...goku,
  id: "al-913",
  name: "Vegeta",
};

const duo = DUO_CARDS.find(
  c => c.id === "duo-goku-vegeta"
)!;

const catalog = [goku, vegeta, duo];

describe("ZENKAI - Ventes premium", () => {
  beforeEach(() => {
    localStorage.clear();
    initializeGuestMarket(catalog, now);
  });

  it("autorise une vente Duo", () => {
    addGuestCollectionCards([
      { userCardId: "duo-copy", card: duo },
    ]);

    const listing = listGuestCopy(
      "duo-copy", duo, "fixed",
      24000, 60, now, null, catalog, 24000
    );

    expect(listing.rarity).toBe("duo");
    expect(listing.premiumReferencePrice).toBe(24000);

    expect(getGuestMarket().listings.find(
      l => l.id === listing.id
    )?.premiumReferencePrice).toBe(24000);

    expect(getGuestCollection().some(
      c => c.id === "duo-copy"
    )).toBe(false);
  });

  it("credite une vente Duo une seule fois", () => {
    addGuestCollectionCards([
      { userCardId: "duo-copy", card: duo },
    ]);

    listGuestCopy(
      "duo-copy", duo, "fixed",
      24000, 60, now, null, catalog, 24000
    );

    const balance = getGuestState().zen;

    settleGuestMarket(now + 31000, () => 24000);
    expect(getGuestState().zen).toBe(balance + 24000);

    settleGuestMarket(now + 32000, () => 24000);
    expect(getGuestState().zen).toBe(balance + 24000);
  });

  it("refuse un achat fictif premium excessif", () => {
    addGuestCollectionCards([
      { userCardId: "duo-copy", card: duo },
    ]);

    const listing = listGuestCopy(
      "duo-copy", duo, "fixed",
      1000000, 60, now, null, catalog, 24000
    );

    expect(listing.npcAt).toBeNull();

    const balance = getGuestState().zen;

    settleGuestMarket(now + 31000);

    expect(getGuestState().zen).toBe(balance);

    cancelGuestListing(listing.id, now + 32000);

    expect(getGuestCollection().some(
      c => c.id === "duo-copy"
    )).toBe(true);
  });

  it("restitue exactement la forme transcendante", () => {
    addGuestCollectionCards([
      {
        userCardId: "awake-copy",
        card: goku,
        transcended: true,
      },
    ]);

    const original = getGuestCollection().find(
      c => c.id === "awake-copy"
    );

    const listing = listGuestCopy(
      "awake-copy", goku, "auction",
      24000, 60, now, 36000, catalog
    );

    expect(listing.rarity).toBe("transcendance");

    settleGuestMarket(now + 1000);

    expect(getGuestMarket().listings.some(
      l => l.id === listing.id
    )).toBe(true);

    cancelGuestListing(listing.id, now + 2000);

    expect(getGuestCollection().find(
      c => c.id === "awake-copy"
    )).toEqual(original);
  });

  it("refuse une seconde vente de la meme copie", () => {
    addGuestCollectionCards([
      { userCardId: "duo-copy", card: duo },
    ]);

    const sell = () => listGuestCopy(
      "duo-copy", duo, "fixed",
      24000, 60, now, null, catalog, 24000
    );

    sell();
    expect(sell).toThrow();
  });
});
