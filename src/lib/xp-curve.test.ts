import { describe, expect, it } from "vitest";
import { xpRequiredForLevel, levelProgress } from "./level";

describe("Rebalanced XP curve", () => {
  it.each([
    [1, 600],
    [25, 1200],
    [50, 1950],
    [100, 3700],
    [150, 5700],
    [200, 7950],
    [250, 10450],
    [300, 13200],
    [349, 16140],
  ])("requires the correct XP at level %i", (level, xp) => {
    expect(xpRequiredForLevel(level)).toBe(xp);
  });

  it("requires exactly 2556925 XP to reach level 350", () => {
    let total = 0;

    for (let level = 1; level < 350; level++) {
      total += xpRequiredForLevel(level);
    }

    expect(total).toBe(2556925);
  });

  it("respects the maximum level", () => {
    expect(levelProgress(2556924).level).toBe(349);
    expect(levelProgress(2556925).level).toBe(350);
    expect(levelProgress(10000000).level).toBe(350);
  });

  it("increases difficulty progressively", () => {
    for (let level = 1; level < 349; level++) {
      expect(xpRequiredForLevel(level + 1))
        .toBeGreaterThan(xpRequiredForLevel(level));
    }
  });
});
