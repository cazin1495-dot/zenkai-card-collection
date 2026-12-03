import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addGuestCollectionCards,
  getGuestState,
  updateGuestState,
  GUEST_COLLECTION_KEY,
} from "./guest-collection";
import type { PulledCard } from "./cards";

function pulledCards(): PulledCard[] {
  return Array.from({ length: 5 }, (_, i) => ({
    userCardId: `reward-copy-${i}`,
    card: {
      id: `reward-card-${i}`,
      name: `Card ${i}`,
      title: "",
      description: "",
      rarity: "commune",
      sort_order: i,
      category: "shonen",
    },
  }));
}

describe("Reward booster consumption", () => {
  beforeEach(() => {
    localStorage.clear();

    updateGuestState((state) => ({
      state: {
        ...state,
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: { divin_1: 2 },
          cosmetics: [],
          showcaseSlots: 0,
        },
        boosterStock: {
          count: 0,
          updatedAt: Date.now(),
        },
      },
      result: undefined,
    }));
  });

  it("consumes a reward without Zen or free boosters", () => {
    const before = getGuestState();

    addGuestCollectionCards(
      pulledCards(), 0, 0, undefined, 1, undefined, "divin_1"
    );

    const after = getGuestState();

    expect(after.levelRewards?.boosters.divin_1).toBe(1);
    expect(after.zen).toBe(before.zen);
    expect(after.boosterStock?.count).toBe(0);
    expect(after.rows).toHaveLength(5);
    expect(after.xp).toBeGreaterThan(before.xp);
  });

  it("rejects unavailable reward boosters", () => {
    const before = getGuestState();

    expect(() => addGuestCollectionCards(
      pulledCards(), 0, 0, undefined, 1, undefined, "divin_ultime"
    )).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("rejects additional Zen costs", () => {
    const before = getGuestState();

    expect(() => addGuestCollectionCards(
      pulledCards(), 100, 0, undefined, 1, undefined, "divin_1"
    )).toThrow();

    expect(getGuestState()).toEqual(before);
  });

  it("preserves rewards when storage fails", () => {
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
      expect(() => addGuestCollectionCards(
        pulledCards(), 0, 0, undefined, 1, undefined, "divin_1"
      )).toThrow();
    } finally {
      spy.mockRestore();
    }

    expect(getGuestState()).toEqual(before);
  });
});
