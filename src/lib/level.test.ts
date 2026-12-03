import { describe, expect, it } from "vitest";
import { MAX_LEVEL } from "./economy";
import { levelProgress, xpRequiredForLevel } from "./level";

const maxLevelXp = Array.from(
  { length: MAX_LEVEL - 1 },
  (_, i) => xpRequiredForLevel(i + 1)
).reduce((sum, xp) => sum + xp, 0);

describe("Maximum player level", () => {
  it("preserves the initial XP curve", () => {
    expect(xpRequiredForLevel(1)).toBe(600);
    expect(xpRequiredForLevel(2)).toBe(625);
    expect(xpRequiredForLevel(3)).toBe(650);
  });

  it("reaches level 349 before the final threshold", () => {
    expect(levelProgress(maxLevelXp - 1).level).toBe(349);
  });

  it("reaches level 350", () => {
    expect(levelProgress(maxLevelXp).level).toBe(350);
  });

  it("never exceeds level 350", () => {
    expect(levelProgress(maxLevelXp + 1000000000).level).toBe(350);
  });

  it("displays full progress at maximum level", () => {
    const result = levelProgress(maxLevelXp);
    expect(result.progress).toBe(result.required);
  });
});
