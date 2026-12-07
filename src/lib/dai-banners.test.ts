import { describe, expect, it } from "vitest";
import { DAI_BANNERS } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Dai exclusive banners", () => {
  it("keeps exclusive banners outside progression and Advent", () => {
    expect(DAI_BANNERS).toHaveLength(4);
    expect(PROFILE_COSMETICS).toHaveLength(18);
    expect(ADVENT_EQUIPMENT).toHaveLength(5);
    for (const item of DAI_BANNERS) {
      expect(PROFILE_COSMETICS.some(c => String(c.id) === item.id)).toBe(false);
      expect(ADVENT_EQUIPMENT.some(c => String(c.id) === item.id)).toBe(false);
    }
  });
  it("requires ownership and the banner category", () => {
    for (const item of DAI_BANNERS) {
      expect(canEquipCosmetic(item.id,"banner",[])).toBe(false);
      expect(canEquipCosmetic(item.id,"banner",[item.id])).toBe(true);
      expect(canEquipCosmetic(item.id,"frame",[item.id])).toBe(false);
    }
  });
  it("renders saved exclusive equipment for friends at any level", () => {
    for (const item of DAI_BANNERS) expect(savedProfileBanner("solar",item.id,1,null).className).toContain(`profile-banner-${item.id}`);
  });
});
