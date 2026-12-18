import { describe, expect, it } from "vitest";
import { DAI_BANNERS, DAI_LUFFY_BANNER, IKEA_BANNER, AQUAELLI_BANNER, KOTA_BANNER, CHAMA_BANNER, JESAISPLUS_BANNER, EXCLUSIVE_BANNERS, isExclusiveBanner, isDaiBanner } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Kota Kaneki exclusive banner", () => {
  it("preserves Kota among the nine exclusive banners", () => {
    expect(EXCLUSIVE_BANNERS).toEqual([...DAI_BANNERS,IKEA_BANNER,DAI_LUFFY_BANNER,AQUAELLI_BANNER,KOTA_BANNER,CHAMA_BANNER,JESAISPLUS_BANNER]);
    expect(new Set(EXCLUSIVE_BANNERS.map(c => c.id)).size).toBe(10);
    expect(isDaiBanner(KOTA_BANNER.id)).toBe(false);
    expect(isExclusiveBanner(KOTA_BANNER.id)).toBe(true);
    expect([...PROFILE_COSMETICS,...ADVENT_EQUIPMENT].some(c => String(c.id) === KOTA_BANNER.id)).toBe(false);
    expect(getProfileCosmetic(KOTA_BANNER.id)).toEqual(KOTA_BANNER);
  });
  it("requires the specific grant and the banner slot", () => {
    expect(canEquipCosmetic(KOTA_BANNER.id,"banner",[])).toBe(false);
    expect(canEquipCosmetic(KOTA_BANNER.id,"banner",EXCLUSIVE_BANNERS.filter(c => c.id !== KOTA_BANNER.id).map(c => c.id))).toBe(false);
    expect(canEquipCosmetic(KOTA_BANNER.id,"banner",[KOTA_BANNER.id])).toBe(true);
    expect(canEquipCosmetic(KOTA_BANNER.id,"frame",[KOTA_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",[KOTA_BANNER.id])).toBe(false);
  });
  it("resolves the saved Kota banner for friends", () => {
    expect(savedProfileBanner("solar",KOTA_BANNER.id,1,null).className).toContain("profile-banner-kota_kaneki");
  });
});
