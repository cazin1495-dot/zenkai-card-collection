import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { addGuestCollectionCards, getGuestState } from "./guest-collection";
import type { BaseRarity, PulledCard } from "./cards";

function pulled(
  rarity: BaseRarity,
  id: string,
  copy: string
): PulledCard {
  return {
    userCardId: copy,
    ...(rarity === "transcendance"
      ? { customTranscendance: true }
      : {}),
    card: {
      id,
      name: id,
      title: "",
      description: "",
      rarity: rarity === "transcendance" ? "mythique" : rarity,
      sort_order: 0,
      category: "shonen",
    },
  };
}

describe("Real card discovery XP", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it.each([
    ["commune", 40],
    ["non_commune", 60],
    ["rare", 100],
    ["epique", 200],
    ["legendaire", 400],
    ["mythique", 800],
    ["transcendance", 2500],
    ["duo", 2500],
  ] as const)("credits real %s discovery XP", (rarity, xp) => {
    addGuestCollectionCards(
      [pulled(rarity, "card-1", "copy-1")],
      0, 0, undefined, 1
    );

    expect(getGuestState().xp).toBe(50 + xp);
  });

  it("credits duplicate cards only once", () => {
    addGuestCollectionCards([
      pulled("mythique", "card-1", "copy-1"),
      pulled("mythique", "card-1", "copy-2"),
    ], 0, 0, undefined, 1);

    expect(getGuestState().xp).toBe(850);
  });

  it("does not credit an already discovered card again", () => {
    addGuestCollectionCards([
      pulled("mythique", "card-1", "copy-1"),
    ], 0, 0, undefined, 1);

    addGuestCollectionCards([
      pulled("mythique", "card-1", "copy-2"),
    ], 0, 0, undefined, 1);

    expect(getGuestState().xp).toBe(900);
  });

  it("credits custom Transcendance at its actual rarity", () => {
    addGuestCollectionCards([
      {
        ...pulled("mythique", "exclusive-1", "copy-1"),
        customTranscendance: true,
      },
    ], 0, 0, undefined, 1);

    expect(getGuestState().xp).toBe(2550);
  });

  it("credits mixed rarity discoveries correctly", () => {
    addGuestCollectionCards([
      pulled("commune", "a", "copy-a"),
      pulled("non_commune", "b", "copy-b"),
      pulled("rare", "c", "copy-c"),
      pulled("epique", "d", "copy-d"),
      pulled("mythique", "e", "copy-e"),
    ], 0, 0, undefined, 1);

    expect(getGuestState().xp).toBe(1250);
  });
});

describe("Shared discovery history", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12));
  });

  afterEach(() => vi.useRealTimers());

  it("does not award discovery XP again across accounts", async () => {
    const { recordBoosterOpen } = await import("./quests");

    recordBoosterOpen(null, 1, [], ["shared-card"]);
    expect(getGuestState().xp).toBe(90);

    recordBoosterOpen("alice", 1, [], ["shared-card"]);
    expect(getGuestState().xp).toBe(140);

    recordBoosterOpen("bob", 1, [], ["shared-card"]);
    expect(getGuestState().xp).toBe(190);
  });
});

describe("Opening XP breakdown", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 30));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("returns the exact XP breakdown for mixed rarities", () => {
    const result = addGuestCollectionCards([
      pulled("commune", "a", "copy-a"),
      pulled("non_commune", "b", "copy-b"),
      pulled("rare", "c", "copy-c"),
      pulled("epique", "d", "copy-d"),
      pulled("mythique", "e", "copy-e"),
    ], 0, 0, undefined, 1);

    expect(result).toEqual({
      boosterXp: 50,
      discoveryXp: 1200,
      discoveries: {
        commune: 1,
        non_commune: 1,
        rare: 1,
        epique: 1,
        mythique: 1,
      },
    });

    expect(getGuestState().xp).toBe(1250);
  });

  it("excludes duplicate cards from the breakdown", () => {
    const result = addGuestCollectionCards([
      pulled("mythique", "a", "copy-1"),
      pulled("mythique", "a", "copy-2"),
      pulled("mythique", "a", "copy-3"),
    ], 0, 0, undefined, 1);

    expect(result).toEqual({
      boosterXp: 50,
      discoveryXp: 800,
      discoveries: { mythique: 1 },
    });
  });

  it("excludes previously discovered cards", () => {
    addGuestCollectionCards([
      pulled("mythique", "a", "copy-1"),
    ], 0, 0, undefined, 1);

    const result = addGuestCollectionCards([
      pulled("mythique", "a", "copy-2"),
    ], 0, 0, undefined, 1);

    expect(result).toEqual({
      boosterXp: 50,
      discoveryXp: 0,
      discoveries: {},
    });

    expect(getGuestState().xp).toBe(900);
  });

  it.each([5, 10])(
    "credits the correct breakdown for x%s openings",
    (count) => {
      const draws = Array.from(
        { length: count * 5 },
        (_, i) => pulled("rare", "a", `copy-${i}`)
      );

      const result = addGuestCollectionCards(
        draws, 0, 0, undefined, count
      );

      expect(result).toEqual({
        boosterXp: count * 50,
        discoveryXp: 100,
        discoveries: { rare: 1 },
      });

      expect(getGuestState().xp).toBe(count * 50 + 100);
    }
  );

  it("distinguishes Duo and Transcendance discoveries", () => {
    const result = addGuestCollectionCards([
      pulled("duo", "duo-a", "copy-1"),
      pulled("transcendance", "trans-a", "copy-2"),
    ], 0, 0, undefined, 1);

    expect(result).toEqual({
      boosterXp: 50,
      discoveryXp: 5000,
      discoveries: {
        duo: 1,
        transcendance: 1,
      },
    });

    expect(getGuestState().xp).toBe(5050);
  });
});
