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
    vi.useFakeTimers({ toFake: ["Date"] });

    try {
      vi.setSystemTime(new Date(2026, 0, 15, 12, 30, 0));

      updateGuestState((state) => ({
        state: {
          ...state,
          boosterStock: {
            count: 0,
            updatedAt: Date.now(),
          },
        },
        result: undefined,
      }));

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
    } finally {
      vi.useRealTimers();
    }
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

describe("Guaranteed booster consumption", () => {
  beforeEach(() => {
    localStorage.clear();

    updateGuestState((state) => ({
      state: {
        ...state,
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: {
            rare: 1,
            epique: 1,
            legendaire: 1,
          },
          cosmetics: [],
          showcaseSlots: 0,
        },
        boosterStock: {
          count: 10,
          updatedAt: Date.now(),
        },
      },
      result: undefined,
    }));
  });

  it.each(["rare", "epique", "legendaire"] as const)(
    "consumes exactly one %s reward",
    (booster) => {
      vi.spyOn(Date.prototype, "getHours").mockReturnValue(12);
      vi.spyOn(Date.prototype, "getMinutes").mockReturnValue(30);

      try {
        const before = getGuestState();

        const cards = pulledCards().map((item, i) =>
          i === 4
            ? { ...item, card: { ...item.card, rarity: booster } }
            : item
        );

        const result = addGuestCollectionCards(
          cards, 0, 0, undefined, 1, undefined, booster
        );

        const after = getGuestState();

        expect(after.levelRewards?.boosters[booster] ?? 0)
          .toBe(0);

        expect(after.zen).toBe(
          before.zen + (booster === "legendaire" ? 100 : 0)
        );

        if (booster === "legendaire") {
          expect(after.levelRewards?.lastRewardedLevel).toBe(2);
          expect(after.levelRewards?.boosters.classique).toBe(1);
        }

        expect(after.boosterStock)
          .toEqual({ ...before.boosterStock, capacity: 20 });

        expect(after.rows).toHaveLength(5);

        const expectedXp = {
          rare: 310,
          epique: 410,
          legendaire: 610,
        }[booster];

        expect(after.xp).toBe(expectedXp);
        expect(result.discoveries[booster]).toBe(1);

        for (const other of ["rare", "epique", "legendaire"] as const) {
          if (other !== booster) {
            expect(after.levelRewards?.boosters[other]).toBe(1);
          }
        }

        expect(() => addGuestCollectionCards(
          cards, 0, 0, undefined, 1, undefined, booster
        )).toThrow();

        expect(getGuestState()).toEqual(after);
      } finally {
        vi.restoreAllMocks();
      }
    }
  );

  it.each(["rare", "epique", "legendaire"] as const)(
    "preserves the %s reward when saving fails",
    (booster) => {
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
        const cards = pulledCards().map((item, i) =>
          i === 4
            ? { ...item, card: { ...item.card, rarity: booster } }
            : item
        );

        expect(() => addGuestCollectionCards(
          cards, 0, 0, undefined, 1, undefined, booster
        )).toThrow();
      } finally {
        spy.mockRestore();
      }

      expect(getGuestState()).toEqual(before);
    }
  );
});
