import { describe, expect, it } from "vitest";
import { DAI_BANNERS, DAI_LUFFY_BANNER, IKEA_BANNER, AQUAELLI_BANNER, KOTA_BANNER, CHAMA_BANNER, JESAISPLUS_BANNER, EXCLUSIVE_BANNERS, isExclusiveBanner } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Aquaelli Ogerpon banner", () => {
  it("preserves the eight exclusive banners including Aquaelli", () => {
    expect(EXCLUSIVE_BANNERS).toHaveLength(10);
    expect(new Set(EXCLUSIVE_BANNERS.map(c => c.id)).size).toBe(10);
    expect(EXCLUSIVE_BANNERS).toEqual([...DAI_BANNERS,IKEA_BANNER,DAI_LUFFY_BANNER,AQUAELLI_BANNER,KOTA_BANNER,CHAMA_BANNER,JESAISPLUS_BANNER]);
    expect(isExclusiveBanner(AQUAELLI_BANNER.id)).toBe(true);
    expect([...PROFILE_COSMETICS,...ADVENT_EQUIPMENT].some(c => String(c.id) === AQUAELLI_BANNER.id)).toBe(false);
    expect(getProfileCosmetic(AQUAELLI_BANNER.id)).toEqual(AQUAELLI_BANNER);
  });
  it("requires ownership and the banner slot", () => {
    expect(canEquipCosmetic(AQUAELLI_BANNER.id,"banner",[])).toBe(false);
    expect(canEquipCosmetic(AQUAELLI_BANNER.id,"banner",[...DAI_BANNERS.map(c => c.id),DAI_LUFFY_BANNER.id,IKEA_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(AQUAELLI_BANNER.id,"banner",[AQUAELLI_BANNER.id])).toBe(true);
    expect(canEquipCosmetic(AQUAELLI_BANNER.id,"frame",[AQUAELLI_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",[AQUAELLI_BANNER.id])).toBe(false);
  });
  it("resolves the saved Ogerpon banner for friends", () => {
    expect(savedProfileBanner("solar",AQUAELLI_BANNER.id,1,null).className).toContain("profile-banner-aquaelli_ogerpon");
  });
});
