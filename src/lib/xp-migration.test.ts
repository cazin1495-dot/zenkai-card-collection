import { beforeEach, describe, expect, it } from "vitest";
import {
  addXp,
  legacyLevelForXp,
  legacyXpRequiredForLevel,
  levelProgress,
} from "./level";
import {
  getGuestState,
  updateGuestState,
} from "./guest-collection";
import { getLevelReward } from "./level-rewards";

function oldXpAtLevel(level: number): number {
  let xp = 0;

  for (let l = 1; l < level; l++) {
    xp += legacyXpRequiredForLevel(l);
  }

  return xp;
}

describe("XP curve migration", () => {
  beforeEach(() => localStorage.clear());

  it("preserves accumulated XP", () => {
    const xp = oldXpAtLevel(150);
    const before = { ...getGuestState(), xp };
    const after = addXp(before, 0);

    expect(after.xp).toBe(xp);
    expect(levelProgress(after.xp).level)
      .toBeGreaterThan(150);
  });

  it("credits only newly reached levels", () => {
    const xp = oldXpAtLevel(150);
    const before = { ...getGuestState(), xp };

    const oldLevel = legacyLevelForXp(xp);
    const newLevel = levelProgress(xp).level;

    let expectedZen = before.zen;

    for (let l = oldLevel + 1; l <= newLevel; l++) {
      expectedZen += getLevelReward(l)?.zen ?? 0;
    }

    const after = addXp(before, 0);

    expect(after.zen).toBe(expectedZen);
    expect(after.levelRewards?.lastRewardedLevel)
      .toBe(newLevel);
  });

  it("never distributes migrated rewards twice", () => {
    const xp = oldXpAtLevel(150);
    const before = { ...getGuestState(), xp };

    const migrated = addXp(before, 0);
    const repeated = addXp(migrated, 0);

    expect(repeated).toEqual(migrated);
  });

  it("persists the migration without duplicating rewards", () => {
    updateGuestState((state) => ({
      state: {
        ...state,
        xp: oldXpAtLevel(150),
      },
      result: undefined,
    }));

    updateGuestState((state) => ({
      state: addXp(state, 0),
      result: undefined,
    }));

    const saved = getGuestState();

    updateGuestState((state) => ({
      state: addXp(state, 0),
      result: undefined,
    }));

    expect(getGuestState()).toEqual(saved);
  });

  it("preserves previously earned reward inventory", () => {
    const before = {
      ...getGuestState(),
      xp: oldXpAtLevel(150),
      levelRewards: {
        lastRewardedLevel: 150,
        boosters: { divin_1: 3 },
        cosmetics: ["cadre_argent", "cadre_or"],
        showcaseSlots: 2,
      },
    };

    const after = addXp(before, 0);

    expect(after.levelRewards?.boosters.divin_1)
      .toBeGreaterThanOrEqual(3);

    expect(after.levelRewards?.cosmetics)
      .toContain("cadre_argent");

    expect(after.levelRewards?.cosmetics)
      .toContain("cadre_or");

    expect(after.levelRewards?.showcaseSlots)
      .toBeGreaterThanOrEqual(2);
  });
});

describe("Automatic XP migration", () => {
  beforeEach(() => localStorage.clear());

  it("does not modify a new player", async () => {
    const { migrateGuestLevelRewards } =
      await import("./guest-collection");

    expect(migrateGuestLevelRewards()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it("automatically migrates an existing player once", async () => {
    const { migrateGuestLevelRewards } =
      await import("./guest-collection");

    const xp = oldXpAtLevel(150);

    updateGuestState((state) => ({
      state: { ...state, xp },
      result: undefined,
    }));

    expect(migrateGuestLevelRewards()).toBe(true);

    const migrated = getGuestState();

    expect(migrated.xp).toBe(xp);
    expect(migrated.levelRewards?.lastRewardedLevel)
      .toBe(levelProgress(xp).level);

    expect(migrateGuestLevelRewards()).toBe(false);
    expect(getGuestState()).toEqual(migrated);
  });

  it("does not reward an already migrated player again", async () => {
    const { migrateGuestLevelRewards } =
      await import("./guest-collection");

    updateGuestState((state) => ({
      state: addXp(state, 100000),
      result: undefined,
    }));

    const before = getGuestState();

    expect(migrateGuestLevelRewards()).toBe(false);
    expect(getGuestState()).toEqual(before);
  });
});
