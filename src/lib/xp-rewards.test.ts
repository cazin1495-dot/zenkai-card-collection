import { describe, expect, it } from "vitest";
import { XP_REWARDS, cardDiscoveryXp } from "./xp-rewards";

describe("XP reward balance", () => {
  it.each([
    ["commune", 40],
    ["non_commune", 60],
    ["rare", 100],
    ["epique", 200],
    ["legendaire", 400],
    ["mythique", 800],
    ["transcendance", 2500],
    ["duo", 2500],
  ] as const)("awards %s discovery XP", (rarity, xp) => {
    expect(cardDiscoveryXp(rarity)).toBe(xp);
  });

  it("awards 50 XP per booster", () => {
    expect(XP_REWARDS.booster).toBe(50);
  });

  it("awards 10 XP per recycled card", () => {
    expect(XP_REWARDS.recycle).toBe(10);
  });

  it("awards 1000 XP per completed album", () => {
    expect(XP_REWARDS.album).toBe(1000);
  });
});
