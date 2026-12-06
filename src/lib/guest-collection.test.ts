// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMON_SLAYER_MYTHIC_CARDS, type Card } from "./cards";
import {
  addGuestCollectionCards,
  getGuestBalance,
  getGuestCollection,
  guestDuplicates,
  guestRecycleGroups,
  GUEST_COLLECTION_KEY,
  recycleGuestCollection,
  getGuestPlus,
  setGuestPlusActive,
  setGuestPlusTier,
  setGuestPlusAvatar,
} from "./guest-collection";
import { GUEST_ZEN_KEY } from "./shards";
import { getQuestState } from "./quests";
import { getGuestState } from "./guest-collection";

const card: Card = {
  id: "card",
  name: "Card",
  title: "",
  rarity: "rare",
  description: "",
  sort_order: 0,
  popularity: 40000,
};

describe("guest collection", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("preserves each draw, keeps the oldest copy and credits the exact value", () => {
    expect(getGuestBalance()).toBe(500);
    addGuestCollectionCards([
      { userCardId: "first", card },
      { userCardId: "second", card },
      { userCardId: "third", card },
    ]);
    const rows = getGuestCollection();
    const duplicates = guestDuplicates([...rows].reverse(), [card]);
    expect(duplicates.map((row) => row.id)).toEqual(["second", "third"]);
    expect(
      recycleGuestCollection(
        duplicates.map((row) => row.id),
        [card],
      ),
      ).toBe(88);
    expect(getGuestCollection().map((row) => row.id)).toEqual(["first"]);
        expect(getGuestBalance()).toBe(588);
    expect(getGuestState().xp).toBe(20);
    expect(getQuestState(null).recycled).toBe(2);
  });

  it("protects transcended and custom copies and rejects stale selections", () => {
    addGuestCollectionCards([
      { userCardId: "first", card },
      { userCardId: "second", card, transcended: true },
      { userCardId: "third", card, customTranscendance: true },
    ]);
    expect(guestDuplicates(getGuestCollection(), [card])).toEqual([]);
        expect(() => recycleGuestCollection(["first"], [card])).toThrow();
    expect(getGuestState().xp).toBe(0);
    expect(getQuestState(null).recycled).toBe(0);
    expect(getGuestCollection()).toHaveLength(3);
    expect(getGuestBalance()).toBe(500);
  });

  it("reclassifies old Demon Slayer exclusives without losing copies or awakened state", () => {
    const hero = DEMON_SLAYER_MYTHIC_CARDS[0]!;
    addGuestCollectionCards([
      { userCardId: "old", card: hero, customTranscendance: true },
      { userCardId: "duplicate", card: hero, customTranscendance: true },
      { userCardId: "awakened", card: hero, transcended: true },
      { userCardId: "other", card, customTranscendance: true },
      { userCardId: "hashira", card: DEMON_SLAYER_MYTHIC_CARDS[5]!, customTranscendance: true },
    ]);
    const rows = getGuestCollection();
    expect(rows.find((row) => row.id === "old")).toMatchObject({ card_id: hero.id, customTranscendance: false, transcended: false });
    expect(rows.find((row) => row.id === "awakened")).toMatchObject({ transcended: true });
    expect(rows.find((row) => row.id === "other")).toMatchObject({ customTranscendance: true });
    expect(rows.find((row) => row.id === "hashira")).toMatchObject({ customTranscendance: true });
    expect(guestDuplicates(rows, [hero, card]).map((row) => row.id)).toEqual(["duplicate"]);
  });

  it("preserves the chronologically oldest copy even with different timestamp offsets", () => {
    const row = { card_id: card.id, transcended: false, awaken_attempted: false };
    const duplicates = guestDuplicates([
      { ...row, id: "newer", obtained_at: "2025-01-01T09:00:00Z" },
      { ...row, id: "oldest", obtained_at: "2025-01-01T10:00:00+02:00" },
    ], [card]);
    expect(duplicates.map((item) => item.id)).toEqual(["newer"]);
  });

  it("keeps an existing balance and rejects malformed storage", () => {
    localStorage.setItem(GUEST_ZEN_KEY, "0");
    expect(getGuestBalance()).toBe(0);
    localStorage.setItem(GUEST_COLLECTION_KEY, "{");
    expect(() => getGuestCollection()).toThrow();
  });

  it("does not delete copies or credit Zen when the atomic write fails", () => {
    addGuestCollectionCards([
      { userCardId: "first", card },
      { userCardId: "second", card },
    ]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage full");
    });
        expect(() => recycleGuestCollection(["second"], [card])).toThrow("storage full");
    expect(getGuestState().xp).toBe(0);
    expect(getQuestState(null).recycled).toBe(0);
    expect(getGuestCollection()).toHaveLength(2);
    expect(getGuestBalance()).toBe(500);
  });

  it("awards the welcome bonus only once and credits the rounded bonus on recycling", () => {
    expect(setGuestPlusActive(true)).toBe(300);
    setGuestPlusAvatar("goku");
    addGuestCollectionCards([
      { userCardId: "first", card },
      { userCardId: "second", card },
    ]);
    expect(recycleGuestCollection(["second"], [card]))	.toBe(53);
    expect(getGuestBalance()).toBe(853);
    expect(getGuestPlus()).toEqual({ active: true, avatar: "goku", welcomeClaimed: true });
    setGuestPlusActive(false);
    expect(setGuestPlusActive(true)).toBe(0);
    expect(getGuestBalance()).toBe(853);
  });

  it("rounds the VIP gain up per rarity and rejects stale batch selections", () => {
    const common: Card = { ...card, id: "common", rarity: "commune", popularity: 32000 };
    const rare: Card = { ...card, id: "rare", rarity: "rare", popularity: 0 };
    setGuestPlusActive(true);
    addGuestCollectionCards([
      { userCardId: "c1", card: common }, { userCardId: "c2", card: common },
      { userCardId: "r1", card: rare }, { userCardId: "r2", card: rare },
      { userCardId: "awakened", card: rare, transcended: true },
    ]);
    const groups = guestRecycleGroups(getGuestCollection(), [common, rare], true);
    expect(groups.get("commune")?.gain).toBe(8);
    expect(groups.get("rare")?.gain).toBe(29);
    expect(() => recycleGuestCollection(["c2"], [common, rare], { rarities: ["commune", "rare"], total: 37 })).toThrow("changé");
    expect(() => recycleGuestCollection(["c2", "r2"], [common, rare], { rarities: ["commune", "rare"], total: 36 })).toThrow("gain a changé");
    expect(getGuestBalance()).toBe(800);
    expect(recycleGuestCollection(["c2", "r2"], [common, rare], { rarities: ["commune", "rare"], total: 37 })).toBe(37);
    expect(getGuestBalance()).toBe(837);
    expect(getGuestCollection().map((row) => row.id)).toEqual(["c1", "r1", "awakened"]);
  });

  it("does not mark welcome as claimed if the activation write fails", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage full");
    });
    expect(() => setGuestPlusActive(true)).toThrow("storage full");
    expect(getGuestBalance()).toBe(500);
    expect(getGuestPlus().welcomeClaimed).toBe(false);
  });
});

describe("subscription tiers", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("limits cumulative welcome rewards to 1000 Zen", () => {
    expect(setGuestPlusTier("plus")).toBe(300);
    expect(setGuestPlusTier("premium")).toBe(300);
    expect(setGuestPlusTier("ultimate")).toBe(400);
    expect(setGuestPlusTier("free")).toBe(0);
    expect(setGuestPlusTier("ultimate")).toBe(0);
    expect(setGuestPlusTier("plus")).toBe(0);
    expect(setGuestPlusTier("ultimate")).toBe(0);
    expect(getGuestBalance()).toBe(1500);
  });

  it("preserves legacy welcome rewards", () => {
    setGuestPlusActive(true);
    setGuestPlusAvatar("goku");
    expect(setGuestPlusTier("ultimate")).toBe(700);
    expect(getGuestBalance()).toBe(1500);
    expect(getGuestPlus()).toMatchObject({
      active: true,
      tier: "ultimate",
      avatar: "goku",
      welcomeZenClaimed: 1000,
    });
  });

  it("preserves collection and XP during tier changes", () => {
    addGuestCollectionCards([{ userCardId: "first", card }]);
    const before = getGuestState();
    setGuestPlusTier("premium");
    expect(getGuestCollection()).toEqual(before.rows);
    expect(getGuestState().xp).toBe(before.xp);
    expect(getGuestBalance()).toBe(before.zen + 600);
  });

  it("does not grant rewards if storage fails", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage full");
    });
    expect(() => setGuestPlusTier("ultimate")).toThrow("storage full");
    expect(getGuestBalance()).toBe(500);
    expect(getGuestPlus().welcomeClaimed).toBe(false);
  });
});

describe("tier recycling bonuses", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it.each([
    ["free", 44],
    ["plus", 53],
    ["premium", 60],
    ["ultimate", 66],
  ] as const)("credits the exact recycling gain for %s", (tier, gain) => {
    setGuestPlusTier(tier);
    addGuestCollectionCards([
      { userCardId: "first", card },
      { userCardId: "second", card },
    ]);
    const balance = getGuestBalance();
    expect(recycleGuestCollection(["second"], [card])).toBe(gain);
    expect(getGuestBalance()).toBe(balance + gain);
    expect(getGuestCollection()).toHaveLength(1);
  });
});

describe("subscription booster capacity", () => {
  const now = 1800000000000;
  const tick = 600000;

  it.each([15, 20, 25, 30])("caps regeneration at %s", async (capacity) => {
    const { refreshGuestBoosterStock } = await import("./guest-collection");
    const stock = { count: capacity - 2, updatedAt: now - 5 * tick, capacity };
    expect(refreshGuestBoosterStock(stock, now, capacity).count).toBe(capacity);
  });

  it("preserves excess boosters after downgrade", async () => {
    const { refreshGuestBoosterStock } = await import("./guest-collection");
    const stock = { count: 30, updatedAt: now - tick, capacity: 30 };
    const next = refreshGuestBoosterStock(stock, now, 15);
    expect(next.count).toBe(30);
    expect(refreshGuestBoosterStock(next, now + 10 * tick, 15).count).toBe(30);
  });

  it("prevents retroactive regeneration after upgrade", async () => {
    const { refreshGuestBoosterStock } = await import("./guest-collection");
    const stock = { count: 15, updatedAt: now - 100 * tick };
    const next = refreshGuestBoosterStock(stock, now, 30);
    expect(next.count).toBe(15);
    expect(next.updatedAt).toBe(now);
    expect(refreshGuestBoosterStock(next, now + tick, 30).count).toBe(16);
  });
});

describe("persisted subscription stock", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("persists the new capacity without retroactive gains", async () => {
    const { getGuestBoosterStock } = await import("./guest-collection");
    setGuestPlusTier("ultimate");

    expect(getGuestState().boosterStock?.capacity).toBe(30);
    expect(getGuestBoosterStock().count).toBe(15);
  });

  it("preserves excess stock and resumes regeneration", async () => {
    const { getGuestBoosterStock } = await import("./guest-collection");
    let now = 1800000000000;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);

    try {
      setGuestPlusTier("ultimate");
      now += 15 * 600000;
      expect(getGuestBoosterStock().count).toBe(30);

      setGuestPlusTier("free");
      expect(getGuestState().boosterStock?.capacity).toBe(15);
      expect(getGuestBoosterStock().count).toBe(30);

      for (let i = 0; i < 16; i++) {
        addGuestCollectionCards(
          [{ userCardId: `stock-${i}`, card }], 0, 1
        );
      }

      expect(getGuestBoosterStock().count).toBe(14);
      now += 600000;
      expect(getGuestBoosterStock().count).toBe(15);
    } finally {
      clock.mockRestore();
    }
  });
});


 // Simulation des abonnements apres la beta.
 // Le verrou reel reste actif dans le code de production.
vi.mock("@/lib/subscription-policy", () => ({
  SUBSCRIPTIONS_ENABLED: true,
}));
