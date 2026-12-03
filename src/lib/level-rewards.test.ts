import { describe, expect, it } from "vitest";
import { MAX_LEVEL, MILESTONES } from "./economy";
import { getLevelReward, MAJOR_LEVEL_REWARDS } from "./level-rewards";

describe("Zenkai level rewards", () => {
  it("defines all 24 milestones", () => {
    expect(Object.keys(MAJOR_LEVEL_REWARDS).map(Number))
      .toEqual(MILESTONES.map(([level]) => level));
    expect(MILESTONES).toHaveLength(24);
  });

  it("rewards classic levels", () => {
    expect(getLevelReward(2)).toEqual({
      zen: 100,
      boosters: { classique: 1 },
    });
  });

  it("does not stack major and classic rewards", () => {
    expect(getLevelReward(15)).toEqual({
      zen: 300,
      boosters: { rare: 1 },
    });
  });

  it("rejects invalid levels", () => {
    expect(getLevelReward(1)).toBeNull();
    expect(getLevelReward(351)).toBeNull();
    expect(getLevelReward(15.5)).toBeNull();
  });

  it("validates all progression rewards", () => {
    let zen = 0;
    let slots = 0;
    const boosters: Record<string, number> = {};

    for (let level = 2; level <= MAX_LEVEL; level++) {
      const reward = getLevelReward(level)!;
      zen += reward.zen;
      slots += reward.showcaseSlots ?? 0;

      for (const [key, count] of Object.entries(reward.boosters ?? {})) {
        boosters[key] = (boosters[key] ?? 0) + count;
      }
    }

    expect(zen).toBe(107050);
    expect(slots).toBe(4);
    expect(boosters).toEqual({
      classique: 325,
      rare: 1,
      epique: 3,
      legendaire: 5,
      sceau_mythique: 4,
      divin_1: 4,
      divin_2: 3,
      divin_3: 3,
      divin_ultime: 4,
    });
  });
});
