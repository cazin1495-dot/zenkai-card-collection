import { describe, expect, it } from "vitest";
import {
  PROFILE_COSMETICS,
  FREE_CHARACTER_AURA_EQUIPMENT,
  canEquipCosmetic,
  getProfileCosmetic,
  getShowcaseCapacity,
} from "./profile-cosmetics";
import { MAJOR_LEVEL_REWARDS } from "./level-rewards";

describe("Progression profile cosmetics", () => {
  it("contains exactly 18 unique cosmetics", () => {
    expect(PROFILE_COSMETICS).toHaveLength(18);

    expect(new Set(
      PROFILE_COSMETICS.map(item => item.id)
    ).size).toBe(18);
  });

  it("matches all major level cosmetic rewards", () => {
    const rewards = Object.entries(MAJOR_LEVEL_REWARDS)
      .flatMap(([level, reward]) =>
        (reward?.cosmetics ?? []).map(id => ({
          id,
          level: Number(level),
        }))
      );

    expect(PROFILE_COSMETICS.map(item => ({
      id: item.id,
      level: item.level,
    }))).toEqual(expect.arrayContaining(rewards));

    expect(rewards).toHaveLength(18);
  });

  it("contains the correct cosmetic categories", () => {
    expect(PROFILE_COSMETICS.filter(
      item => item.category === "frame"
    )).toHaveLength(5);

    expect(PROFILE_COSMETICS.filter(
      item => item.category === "aura"
    )).toHaveLength(5);

    expect(PROFILE_COSMETICS.filter(
      item => item.category === "crown"
    )).toHaveLength(3);

    expect(PROFILE_COSMETICS.filter(
      item => item.category === "banner"
    )).toHaveLength(5);
  });

  it("allows unlocked cosmetics", () => {
    for (const item of PROFILE_COSMETICS) {
      expect(canEquipCosmetic(
        item.id, item.category, [item.id]
      )).toBe(true);
    }
  });

  it("rejects locked cosmetics", () => {
    for (const item of PROFILE_COSMETICS) {
      expect(canEquipCosmetic(
        item.id, item.category, []
      )).toBe(false);
    }
  });

  it("rejects cosmetics from another category", () => {
    expect(canEquipCosmetic(
      "cadre_argent", "aura", ["cadre_argent"]
    )).toBe(false);
  });

  it("rejects unknown cosmetic identifiers", () => {
    expect(getProfileCosmetic("unknown")).toBeUndefined();

    expect(canEquipCosmetic(
      "unknown", "frame", ["unknown"]
    )).toBe(false);
  });

  it.each([
    [0, 8],
    [1, 9],
    [2, 10],
    [3, 11],
    [4, 12],
    [100, 12],
    [-1, 8],
    [1.5, 8],
    [NaN, 8],
    [Infinity, 8],
  ])("converts %s extra slots into %s slots", (extra, total) => {
    expect(getShowcaseCapacity(extra)).toBe(total);
  });
});

describe("Free character auras", () => {
  it("keeps eight unique free auras outside the 18 progression rewards", () => {
    expect(FREE_CHARACTER_AURA_EQUIPMENT).toHaveLength(8);
    expect(new Set(FREE_CHARACTER_AURA_EQUIPMENT.map(item => item.id)).size).toBe(8);
    for (const item of FREE_CHARACTER_AURA_EQUIPMENT) {
      expect(item.level).toBe(1);
      expect(getProfileCosmetic(item.id)).toEqual(item);
      expect(PROFILE_COSMETICS.some(old => String(old.id) === item.id)).toBe(false);
      expect(canEquipCosmetic(item.id, "aura", [])).toBe(true);
      for (const category of ["frame", "crown", "banner"] as const) {
        expect(canEquipCosmetic(item.id, category, [item.id])).toBe(false);
      }
    }
  });
});
