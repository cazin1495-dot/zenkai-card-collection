import { describe, expect, it } from "vitest";
import { DAI_BANNERS, DAI_LUFFY_BANNER, EXCLUSIVE_BANNERS, IKEA_BANNER, isExclusiveBanner } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Dai Luffy Gear 5 banner", () => {
  it("preserves four historical Dai banners and Ikea, adds one exclusive", () => {
    expect(DAI_BANNERS).toHaveLength(4);
    expect(EXCLUSIVE_BANNERS).toHaveLength(10);
    expect(new Set(EXCLUSIVE_BANNERS.map(c=>c.id)).size).toBe(10);
    expect(isExclusiveBanner(DAI_LUFFY_BANNER.id)).toBe(true);
    expect([...PROFILE_COSMETICS, ...ADVENT_EQUIPMENT].some(c => String(c.id) === DAI_LUFFY_BANNER.id)).toBe(false);
    expect(getProfileCosmetic(DAI_LUFFY_BANNER.id)).toEqual(DAI_LUFFY_BANNER);
  });
  it("requires the distinct grant and correct slot", () => {
    expect(canEquipCosmetic(DAI_LUFFY_BANNER.id,"banner",[])).toBe(false);
    expect(canEquipCosmetic(DAI_LUFFY_BANNER.id,"banner",[IKEA_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(DAI_LUFFY_BANNER.id,"banner",DAI_BANNERS.map(c=>c.id))).toBe(false);
    expect(canEquipCosmetic(DAI_LUFFY_BANNER.id,"banner",[DAI_LUFFY_BANNER.id])).toBe(true);
    expect(canEquipCosmetic(DAI_LUFFY_BANNER.id,"frame",[DAI_LUFFY_BANNER.id])).toBe(false);
  });
  it("resolves saved Luffy banner for friends", () => {
    expect(savedProfileBanner("solar",DAI_LUFFY_BANNER.id,1,null).className).toContain("profile-banner-dai_luffy_gear5");
  });
});
