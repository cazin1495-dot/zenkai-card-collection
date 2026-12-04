import { describe, expect, it } from "vitest";
import { addXp, xpRequiredForLevel, levelProgress } from "./level";
import type { GuestState } from "./guest-collection";

function xpAtLevel(level: number): number {
  return Array.from(
    { length: level - 1 },
    (_, i) => xpRequiredForLevel(i + 1)
  ).reduce((sum, xp) => sum + xp, 0);
}

function initialState(xp = 0): GuestState {
  return {
    rows: [],
    zen: 500,
    xp,
    levelRewards: {
      lastRewardedLevel: levelProgress(xp).level,
      boosters: {},
      cosmetics: [],
      showcaseSlots: 0,
    },
    plus: {
      active: false,
      avatar: null,
      welcomeClaimed: false,
    },
  };
}

describe("Level reward distribution", () => {
  it("awards Zen and a classic booster", () => {
    const state = addXp(initialState(), 600);
    expect(state.zen).toBe(600);
    expect(state.levelRewards?.boosters.classique).toBe(1);
    expect(state.levelRewards?.lastRewardedLevel).toBe(2);
  });

  it("awards the major level 15 reward", () => {
    const state = addXp(
      initialState(xpAtLevel(15) - 1), 1
    );
    expect(state.zen).toBe(800);
    expect(state.levelRewards?.boosters.rare).toBe(1);
    expect(state.levelRewards?.boosters.classique).toBeUndefined();
  });

  it("awards cosmetics at level 30", () => {
    const state = addXp(
      initialState(xpAtLevel(30) - 1), 1
    );
    expect(state.zen).toBe(1000);
    expect(state.levelRewards?.boosters.epique).toBe(1);
    expect(state.levelRewards?.cosmetics).toContain("cadre_argent");
  });

  it("awards showcase slots at level 45", () => {
    const state = addXp(
      initialState(xpAtLevel(45) - 1), 1
    );
    expect(state.zen).toBe(1250);
    expect(state.levelRewards?.boosters.epique).toBe(2);
    expect(state.levelRewards?.showcaseSlots).toBe(1);
  });

  it("does not award the same level twice", () => {
    const state = addXp(initialState(), 600);
    expect(addXp(state, 0)).toEqual(state);
  });

  it("awards every crossed level up to 350", () => {
    const state = addXp(initialState(), xpAtLevel(350));
    expect(state.levelRewards?.lastRewardedLevel).toBe(350);
    expect(state.levelRewards?.boosters.classique).toBe(325);
    expect(state.levelRewards?.boosters.divin_ultime).toBe(4);
    expect(state.levelRewards?.showcaseSlots).toBe(4);
    expect(state.levelRewards?.cosmetics).toContain("couronne_ultime");
  });

  it("does not award extra rewards beyond level 350", () => {
    const state = addXp(initialState(), xpAtLevel(350));
    const next = addXp(state, 10000000);
    expect(next.zen).toBe(state.zen);
    expect(next.levelRewards).toEqual(state.levelRewards);
  });

  it("does not duplicate previous rewards for migrated players", () => {
    const state = initialState(xpAtLevel(150));
    const next = addXp(state, 0);
    expect(next.zen).toBe(500);
    expect(next.levelRewards?.boosters).toEqual({});
    expect(next.levelRewards?.lastRewardedLevel).toBe(150);
  });
});
