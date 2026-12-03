import { beforeEach, describe, expect, it } from "vitest";
import { addXp, xpRequiredForLevel } from "./level";
import {
  getGuestState,
  updateGuestState,
} from "./guest-collection";

function xpAtLevel(level: number): number {
  return Array.from(
    { length: level - 1 },
    (_, i) => xpRequiredForLevel(i + 1)
  ).reduce((sum, xp) => sum + xp, 0);
}

describe("Level reward persistence", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("persists classic booster rewards", () => {
    updateGuestState((state) => ({
      state: addXp(state, 600),
      result: undefined,
    }));

    const saved = getGuestState();

    expect(saved.xp).toBe(600);
    expect(saved.levelRewards?.boosters.classique).toBe(1);
    expect(saved.levelRewards?.lastRewardedLevel).toBe(2);
  });

  it("persists major rewards and cosmetics", () => {
    updateGuestState((state) => ({
      state: addXp(state, xpAtLevel(30)),
      result: undefined,
    }));

    const saved = getGuestState();

    expect(saved.levelRewards?.boosters.rare).toBe(1);
    expect(saved.levelRewards?.boosters.epique).toBe(1);
    expect(saved.levelRewards?.cosmetics).toContain("cadre_argent");
    expect(saved.levelRewards?.lastRewardedLevel).toBe(30);
  });

  it("does not duplicate persisted rewards", () => {
    updateGuestState((state) => ({
      state: addXp(state, 600),
      result: undefined,
    }));

    const before = getGuestState();

    updateGuestState((state) => ({
      state: addXp(state, 0),
      result: undefined,
    }));

    const after = getGuestState();

    expect(after.zen).toBe(before.zen);
    expect(after.levelRewards).toEqual(before.levelRewards);
  });

  it("persists all rewards up to level 350", () => {
    updateGuestState((state) => ({
      state: addXp(state, xpAtLevel(350)),
      result: undefined,
    }));

    const saved = getGuestState();

    expect(saved.levelRewards?.lastRewardedLevel).toBe(350);
    expect(saved.levelRewards?.boosters.classique).toBe(325);
    expect(saved.levelRewards?.boosters.divin_ultime).toBe(4);
    expect(saved.levelRewards?.showcaseSlots).toBe(4);
    expect(saved.levelRewards?.cosmetics).toContain("couronne_ultime");
  });
});
