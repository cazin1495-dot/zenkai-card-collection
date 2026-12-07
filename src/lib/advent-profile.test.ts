import { ADVENT_EQUIPMENT, PROFILE_COSMETICS, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { describe, expect, it } from "vitest";
import { ADVENT_PROFILE_COSMETICS, adventProfileCosmetic, availableAdventProfileCosmetics, ownsAdventProfileCosmetic } from "./advent-profile";

describe("Advent profile cosmetics", () => {
  it("keeps seven distinct rewards and the exact claim days", () => {
    expect(ADVENT_PROFILE_COSMETICS.map(item => item.day)).toEqual([5,10,15,20,25,25,25]);
    expect(new Set(ADVENT_PROFILE_COSMETICS.map(item => item.id)).size).toBe(7);
    expect(ADVENT_PROFILE_COSMETICS.filter(item => item.category === "frame")).toHaveLength(3);
    expect(ADVENT_PROFILE_COSMETICS.filter(item => item.category === "banner")).toHaveLength(2);
    expect(ADVENT_PROFILE_COSMETICS.filter(item => item.category === "title")).toHaveLength(2);
  });
  it("does not infer unlocks without a receipt", () => {
    expect(availableAdventProfileCosmetics("frame", [])).toEqual([]);
    expect(ownsAdventProfileCosmetic("frame", "noel_2026_flocon", [])).toBe(false);
  });
  it("matches the server category and identifier exactly", () => {
    const owned = [{category:"frame", id:"noel_2026_flocon"}];
    expect(availableAdventProfileCosmetics("frame", owned).map(item=>item.id)).toEqual(["noel_2026_flocon"]);
    expect(ownsAdventProfileCosmetic("banner", "noel_2026_flocon", owned)).toBe(false);
    expect(ownsAdventProfileCosmetic("frame", "unrecognized", [{category:"frame",id:"unrecognized"}])).toBe(false);
    expect(adventProfileCosmetic("title", "Gardien de l’Hiver")?.day).toBe(10);
    expect(adventProfileCosmetic("title", "Gardien de l'Hiver")).toBeUndefined();
  });
});


describe("Advent profile equipment integration", () => {
  it("keeps the existing level catalogue unchanged", () => {
    expect(PROFILE_COSMETICS).toHaveLength(18);
    expect(ADVENT_EQUIPMENT).toHaveLength(5);
    expect(PROFILE_COSMETICS.some(item => item.id.startsWith("noel_2026"))).toBe(false);
  });
  it("requires explicit ownership and the right equipment slot", () => {
    for (const item of ADVENT_EQUIPMENT) {
      expect(getProfileCosmetic(item.id)?.category).toBe(item.category);
      expect(canEquipCosmetic(item.id, item.category, [])).toBe(false);
      expect(canEquipCosmetic(item.id, item.category, [item.id])).toBe(true);
      expect(canEquipCosmetic(item.id, "aura", [item.id])).toBe(false);
    }
    expect(getProfileCosmetic("Souverain de Noël")).toBeUndefined();
  });
});
