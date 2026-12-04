import {
  beforeEach, describe, expect, it, vi,
} from "vitest";
import {
  redeemMythicSeal,
  getGuestState,
  updateGuestState,
  GUEST_COLLECTION_KEY,
} from "./guest-collection";
import { getQuestState, getSecretQuests } from "./quests";
import type { PulledCard } from "./cards";

function mythic(copyId = "copy-1"): PulledCard {
  return {
    userCardId: copyId,
    card: {
      id: "mythic-card",
      name: "Mythique test",
      title: "",
      description: "",
      rarity: "mythique",
      sort_order: 0,
    },
  };
}

describe("Mythic seal consumption", () => {
  beforeEach(() => {
    localStorage.clear();

    updateGuestState(state => ({
      state: {
        ...state,
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: { sceau_mythique: 2 },
          cosmetics: [],
          showcaseSlots: 0,
        },
        boosterStock: {
          count: 10,
          updatedAt: Date.now(),
        },
        pityByAccount: {
          guest: 249,
          player: 100,
        },
      },
      result: undefined,
    }));
  });

  it("consumes one seal and grants 800 discovery XP", () => {
    const before = getGuestState();
    const quests = getQuestState(null);
    const secrets = getSecretQuests();

    const result = redeemMythicSeal(mythic());
    const after = getGuestState();

    expect(after.rows).toHaveLength(1);
    expect(after.xp).toBe(800);
    expect(after.levelRewards?.boosters.sceau_mythique).toBe(1);

    expect(result).toEqual({
      boosterXp: 0,
      discoveryXp: 800,
      discoveries: { mythique: 1 },
    });

    expect(after.zen).toBe(before.zen + 100);
    expect(after.levelRewards?.boosters.classique).toBe(1);
    expect(after.levelRewards?.lastRewardedLevel).toBe(2);

    expect(after.boosterStock).toEqual(before.boosterStock);
    expect(after.pityByAccount).toEqual(before.pityByAccount);
    expect(getQuestState(null).boosters).toBe(quests.boosters);
    expect(getSecretQuests()).toEqual(secrets);
  });

  it("does not grant discovery XP twice", () => {
    redeemMythicSeal(mythic());
    const before = getGuestState();

    const result = redeemMythicSeal(mythic("copy-2"));

    expect(result.discoveryXp).toBe(0);
    expect(result.boosterXp).toBe(0);
    expect(getGuestState().xp).toBe(before.xp);
    expect(getGuestState().zen).toBe(before.zen);
    expect(getGuestState().rows).toHaveLength(2);
    expect(getGuestState().levelRewards?.boosters.sceau_mythique).toBe(0);
  });

  it("remembers discoveries after a card leaves the collection", () => {
    redeemMythicSeal(mythic());

    updateGuestState(state => ({
      state: { ...state, rows: [] },
      result: undefined,
    }));

    expect(redeemMythicSeal(
      mythic("copy-2")
    ).discoveryXp).toBe(0);

    expect(getGuestState().xp).toBe(800);
  });

  it("rejects opening when no seal remains", () => {
    redeemMythicSeal(mythic());
    redeemMythicSeal(mythic("copy-2"));

    const before = getGuestState();

    expect(() => redeemMythicSeal(
      mythic("copy-3")
    )).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("rejects duplicate copy identifiers", () => {
    redeemMythicSeal(mythic());

    const before = getGuestState();

    expect(() => redeemMythicSeal(mythic())).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("rejects non-Mythic cards", () => {
    const before = getGuestState();
    const item = mythic();

    item.card.rarity = "legendaire";

    expect(() => redeemMythicSeal(item)).toThrow();
    expect(getGuestState()).toEqual(before);
  });

  it("rejects Transcendance copies", () => {
    const before = getGuestState();

    expect(() => redeemMythicSeal({
      ...mythic(),
      customTranscendance: true,
    })).toThrow();

    expect(() => redeemMythicSeal({
      ...mythic(),
      transcended: true,
    })).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("preserves the seal if saving fails", () => {
    const before = getGuestState();
    const original = Storage.prototype.setItem;

    const spy = vi.spyOn(Storage.prototype, "setItem")
      .mockImplementation(function (
        this: Storage, key: string, value: string
      ) {
        if (key === GUEST_COLLECTION_KEY) {
          throw new Error("Storage failure");
        }

        original.call(this, key, value);
      });

    try {
      expect(() => redeemMythicSeal(mythic())).toThrow();
    } finally {
      spy.mockRestore();
    }

    expect(getGuestState()).toEqual(before);
  });
});

describe("Mythic seal transaction protection", () => {
  beforeEach(() => {
    localStorage.clear();

    updateGuestState(state => ({
      state: {
        ...state,
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: { sceau_mythique: 1 },
          cosmetics: [],
          showcaseSlots: 0,
        },
      },
      result: undefined,
    }));
  });

  it("rejects a seal through the standard booster transaction", async () => {
    const { addGuestCollectionCards } = await import(
      "./guest-collection"
    );

    const before = getGuestState();

    expect(() => addGuestCollectionCards(
      [mythic()],
      0, 0, undefined, 1, undefined,
      "sceau_mythique"
    )).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("rejects a catalogue Transcendance marked as Mythic", () => {
    const before = getGuestState();

    const item = mythic();

    item.card.transcendance_series_number = "ZEN-001-TR";

    expect(() => redeemMythicSeal(item)).toThrow();

    expect(getGuestState()).toEqual(before);
  });
});
