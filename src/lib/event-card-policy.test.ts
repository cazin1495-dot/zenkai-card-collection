// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BEACH_OFFERS } from "./beach-cards";
import { CHRISTMAS_OFFERS } from "./christmas-cards";
import { displayRarity, resolveCardIllustration } from "@/components/AnimeCard";
import { InspectableCard } from "@/components/Transcendance";
import { createElement } from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { applyChristmasPurchase } from "./christmas-shop";
import { isEventExclusiveCardId } from "./event-card-policy";
import { isDrawableCard } from "./drawable-cards";
import { inPack, PACKS, type Card } from "./cards";
import { getMarketReferencePrice } from "./market-reference";
import {
  getGuestState,
  getGuestBalance,
  getGuestCollection,
  updateGuestState,
  guestDuplicates,
  recycleGuestCollection,
  addGuestCollectionCards,
} from "./guest-collection";
import {
  initializeGuestMarket,
  ensureGuestAuctions,
  getGuestMarket,
  listGuestCopy,
  buyGuestListing,
  buyoutGuestAuction,
  bidOnGuestListing,
  settleGuestMarket,
  type MarketListing,
} from "./guest-market";

const offer = CHRISTMAS_OFFERS[0]!;
const christmas = offer.card;
const now = 1_700_000_000_000;
const date = new Date(now).toISOString();

const normal: Card = {
  id: "r",
  name: "Rare",
  rarity: "rare",
  title: "",
  description: "",
  sort_order: 0,
};

const mythic: Card = {
  ...normal,
  id: "normal-mythic-test",
  name: "Mythique test",
  rarity: "mythique",
};

function purchaseForTest() {
  updateGuestState(state => ({
    state: applyChristmasPurchase(
      { ...state, zen: 10000 },
      offer,
      "christmas-copy",
      date,
    ),
    result: undefined,
  }));
}

describe("Exclusivites evenementielles Zenkai", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(Date, "now").mockReturnValue(now);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(CHRISTMAS_OFFERS)(
    "protege chaque carte Noel du catalogue",
    ({ card }) => {
      expect(isEventExclusiveCardId(card.id)).toBe(true);
      expect(isDrawableCard(card)).toBe(false);
      expect(getMarketReferencePrice(card)).toBeNull();

      for (const pack of PACKS) {
        expect(inPack(card, pack.id)).toBe(false);
      }
    }
  );

  it("conserve la rarete des huit cartes Noel meme avec des indicateurs de transformation", () => {
    for (const { card } of CHRISTMAS_OFFERS) {
      expect(displayRarity(card, false, false)).toBe("mythique");
      expect(displayRarity(card, true, false)).toBe("mythique");
      expect(displayRarity(card, false, true)).toBe("mythique");
      expect(displayRarity(card, true, true)).toBe("mythique");
    }
  });

  it("refuse les formes transformees des cartes evenementielles a leur enregistrement", () => {
    addGuestCollectionCards([
      {
        userCardId: "event-transformation-test",
        card: christmas,
        transcended: true,
        customTranscendance: true,
      },
    ]);

    expect(getGuestCollection()).toHaveLength(1);
    expect(getGuestCollection()[0]).toMatchObject({
      card_id: christmas.id,
      transcended: false,
      awaken_attempted: false,
      customTranscendance: false,
    });
  });

  it("preserve le mecanisme de Transcendance des cartes classiques", () => {
    expect(displayRarity(mythic, false, false)).toBe("mythique");
    expect(displayRarity(mythic, true, false)).toBe("transcendance");
    expect(displayRarity(mythic, false, true)).toBe("transcendance");
  });

  it("conserve les huit illustrations Noel originales", () => {
    for (const { card } of CHRISTMAS_OFFERS) {
      const original = resolveCardIllustration(card, false, false);

      expect(original).toBeTruthy();
      expect(resolveCardIllustration(card, true, false)).toBe(original);
      expect(resolveCardIllustration(card, false, true)).toBe(original);
      expect(resolveCardIllustration(card, true, true)).toBe(original);
    }
  });

  it("normalise les anciennes cartes Noel sans perdre les donnees de collection", () => {
    const before = getGuestState();

    const legacyChristmas = {
      id: "legacy-christmas",
      card_id: christmas.id,
      obtained_at: date,
      transcended: true,
      awaken_attempted: true,
      customTranscendance: true,
    };

    const classic = {
      ...legacyChristmas,
      id: "legacy-classic",
      card_id: mythic.id,
    };

    const raw = JSON.stringify({
      ...before,
      rows: [legacyChristmas, classic],
    });

    localStorage.setItem("zenkai_guest_collection", raw);

    const restored = getGuestState();

    expect(restored.rows).toEqual([
      {
        ...legacyChristmas,
        transcended: false,
        awaken_attempted: false,
        customTranscendance: false,
      },
      classic,
    ]);

    expect(restored.zen).toBe(before.zen);
    expect(restored.xp).toBe(before.xp);
    expect(localStorage.getItem("zenkai_guest_collection")).toBe(raw);
  });

  it("bloque les cinematiques Noel et conserve celles des cartes classiques", () => {
    const { container, rerender } = render(
      createElement(InspectableCard, {
        card: christmas,
        transcended: true,
      })
    );

    expect(screen.queryByRole("button", {
      name: `Inspecter ${christmas.name}`,
    })).toBeNull();

    expect(container.querySelector(".zenkai-christmas-front")).not.toBeNull();
    expect(container.querySelector("[data-transcendence-id]")).toBeNull();

    rerender(createElement(InspectableCard, {
      card: mythic,
      transcended: true,
    }));

    expect(screen.getByRole("button", {
      name: `Inspecter ${mythic.name}`,
    })).toBeTruthy();
  });

  it("preserve les cartes classiques", () => {
    expect(isEventExclusiveCardId(normal.id)).toBe(false);
    expect(isDrawableCard(normal)).toBe(true);
    expect(inPack(normal, "shonen")).toBe(true);
    expect(getMarketReferencePrice(normal)).toBeGreaterThan(0);
  });

  it("debite exactement le prix boutique et conserve la carte", () => {
    purchaseForTest();

    expect(getGuestBalance()).toBe(10000 - offer.priceZen!);
    expect(getGuestCollection()).toHaveLength(1);
    expect(getGuestCollection()[0]).toMatchObject({
      card_id: christmas.id,
      transcended: false,
      customTranscendance: false,
    });
  });

  it("interdit un deuxieme achat", () => {
    purchaseForTest();

    const before = getGuestState();

    expect(() => applyChristmasPurchase(
      { ...before, zen: 10000 },
      offer,
      "second-copy",
      date,
    )).toThrow(/deja/);

    expect(getGuestState()).toEqual(before);
  });

  it("refuse un achat sans suffisamment de Zen", () => {
    const before = getGuestState();

    expect(() => applyChristmasPurchase(
      { ...before, zen: 0 },
      offer,
      "unaffordable-copy",
      date,
    )).toThrow(/insuffisant/);

    expect(getGuestState()).toEqual(before);
  });

  it("interdit les ventes fixes et les encheres", () => {
    purchaseForTest();
    initializeGuestMarket([normal], now);

    const before = getGuestState();

    expect(() => listGuestCopy(
      "christmas-copy", christmas,
      "fixed", 100, 60, now
    )).toThrow(/evenementielle/);

    expect(() => listGuestCopy(
      "christmas-copy", christmas,
      "auction", 100, 60, now
    )).toThrow(/evenementielle/);

    expect(getGuestState()).toEqual(before);
  });

  it("exclut Noel des offres et encheres fictives", () => {
    initializeGuestMarket([christmas, mythic], now);
    ensureGuestAuctions([christmas, mythic], now);

    const market = getGuestState().market as {
      listings: MarketListing[];
    };

    const listings = market.listings;

    expect(listings.some(item =>
      item.kind === "fixed"
    )).toBe(true);

    expect(listings.some(item =>
      item.kind === "auction"
    )).toBe(true);

    expect(listings.every(item =>
      !isEventExclusiveCardId(item.cardId)
    )).toBe(true);
  });

  it("interdit le recyclage meme avec un doublon", () => {
    purchaseForTest();

    updateGuestState(state => ({
      state: {
        ...state,
        rows: [
          ...state.rows,
          { ...state.rows[0]!, id: "duplicate-noel" },
        ],
      },
      result: undefined,
    }));

    const before = getGuestState();

    expect(guestDuplicates(
      before.rows, [christmas]
    )).toEqual([]);

    expect(() => recycleGuestCollection(
      ["duplicate-noel"], [christmas]
    )).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("bloque les anciennes offres et rembourse une seule fois", () => {
    initializeGuestMarket([normal], now);

    const fixed = getGuestMarket().listings.find(
      item => item.kind === "fixed"
    )!;

    expect(fixed).toBeDefined();

    const auction: MarketListing = {
      ...fixed,
      id: "legacy-event-auction-test",
      kind: "auction",
      price: 100,
      endAt: now + 60 * 60_000,
      npcAt: null,
      bid: null,
      bidder: null,
      bidCount: 0,
      bidderName: null,
      rivalAt: null,
      buyoutPrice: 300,
    };

    updateGuestState(state => ({
      state: {
        ...state,
        market: { listings: [fixed, auction] },
      },
      result: undefined,
    }));

    bidOnGuestListing(auction.id, 100, now);

    const listings = getGuestMarket().listings.map(item =>
      [fixed.id, auction.id].includes(item.id)
        ? {
            ...item,
            cardId: christmas.id,
            cardName: christmas.name,
            rarity: "mythique" as const,
            buyoutPrice: item.kind === "auction" ? 300 : null,
          }
        : item
    );

    updateGuestState(state => ({
      state: { ...state, market: { listings } },
      result: undefined,
    }));

    const balance = getGuestBalance();

    expect(getGuestMarket().listings).toHaveLength(0);

    expect(() => buyGuestListing(
      fixed.id, now
    )).toThrow(/evenementielle/);

    expect(() => buyoutGuestAuction(
      auction.id, now
    )).toThrow(/evenementielle/);

    expect(() => bidOnGuestListing(
      auction.id, 150, now
    )).toThrow(/evenementielle/);

    expect(getGuestBalance()).toBe(balance);

    settleGuestMarket(now);
    expect(getGuestBalance()).toBe(balance + 100);
    expect(getGuestCollection()).toEqual([]);

    settleGuestMarket(now);
    expect(getGuestBalance()).toBe(balance + 100);
  });

  it("restitue une ancienne carte listee sans la dupliquer", () => {
    initializeGuestMarket([normal], now);

    addGuestCollectionCards([
      { userCardId: "old-copy", card: normal },
    ]);

    const original = getGuestCollection()[0]!;
    const restored = { ...original, card_id: christmas.id };

    const listing = listGuestCopy(
      "old-copy", normal, "fixed",
      100, 60, now
    );

    const listings = getGuestMarket().listings.map(item =>
      item.id === listing.id
        ? {
            ...item,
            cardId: christmas.id,
            cardName: christmas.name,
            rarity: "mythique" as const,
            copy: restored,
          }
        : item
    );

    updateGuestState(state => ({
      state: { ...state, market: { listings } },
      result: undefined,
    }));

    const balance = getGuestBalance();

    settleGuestMarket(now);
    expect(getGuestCollection()).toEqual([restored]);
    expect(getGuestBalance()).toBe(balance);

    settleGuestMarket(now);
    expect(getGuestCollection()).toEqual([restored]);
    expect(getGuestBalance()).toBe(balance);
  });
});


describe("Exclusivite Bonne Annee 2027", () => {
  const card: Card = { ...mythic, id: "event-bonne-annee-2027", name: "Bonne Année 2027" };
  it("exclut la carte des boosters et de la Bourse", () => {
    expect(isEventExclusiveCardId(card.id)).toBe(true);
    expect(isDrawableCard(card)).toBe(false);
    expect(getMarketReferencePrice(card)).toBeNull();
    for (const pack of PACKS) expect(inPack(card, pack.id)).toBe(false);
  });
  it("conserve la rarete et les protections existantes", () => {
    expect(displayRarity(card, true, true)).toBe("mythique");
    expect(isEventExclusiveCardId(christmas.id)).toBe(true);
    expect(isEventExclusiveCardId(normal.id)).toBe(false);
    expect(isEventExclusiveCardId(card.id + "-other")).toBe(false);
  });
});

describe("Exclusivites Plage 2027", () => {
  it.each(BEACH_OFFERS)("protege $card.id", ({ card }) => {
    expect(isEventExclusiveCardId(card.id)).toBe(true);
    expect(isDrawableCard(card)).toBe(false);
    expect(getMarketReferencePrice(card)).toBeNull();
    expect(displayRarity(card,true,true)).toBe("mythique");
    expect(resolveCardIllustration(card,true,true)).toBe(card.image_url);
    for (const pack of PACKS) expect(inPack(card,pack.id)).toBe(false);
  });
  it("contient huit references distinctes et les prix valides", () => {
    expect(new Set(BEACH_OFFERS.map(offer => offer.card.id)).size).toBe(8);
    expect(BEACH_OFFERS.reduce((sum,offer)=>sum+offer.priceZen,0)).toBe(50500);
  });
});
