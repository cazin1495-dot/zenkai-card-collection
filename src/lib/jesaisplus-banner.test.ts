import { describe, expect, it } from "vitest";
import { DAI_BANNERS, DAI_LUFFY_BANNER, IKEA_BANNER, AQUAELLI_BANNER, KOTA_BANNER, CHAMA_BANNER, JESAISPLUS_BANNER, EXCLUSIVE_BANNERS, isExclusiveBanner, isDaiBanner } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Jesaisplus Kirua exclusive banner", () => {
  it("preserves the nine historical banners and adds a distinct tenth", () => {
    expect(EXCLUSIVE_BANNERS).toEqual([...DAI_BANNERS,IKEA_BANNER,DAI_LUFFY_BANNER,AQUAELLI_BANNER,KOTA_BANNER,CHAMA_BANNER,JESAISPLUS_BANNER]);
    expect(new Set(EXCLUSIVE_BANNERS.map(c => c.id)).size).toBe(10);
    expect(isDaiBanner(JESAISPLUS_BANNER.id)).toBe(false);
    expect(isExclusiveBanner(JESAISPLUS_BANNER.id)).toBe(true);
    expect([...PROFILE_COSMETICS,...ADVENT_EQUIPMENT].some(c => String(c.id) === JESAISPLUS_BANNER.id)).toBe(false);
    expect(getProfileCosmetic(JESAISPLUS_BANNER.id)).toEqual(JESAISPLUS_BANNER);
  });
  it("requires the specific grant and the banner slot", () => {
    expect(canEquipCosmetic(JESAISPLUS_BANNER.id,"banner",[])).toBe(false);
    expect(canEquipCosmetic(JESAISPLUS_BANNER.id,"banner",EXCLUSIVE_BANNERS.filter(c => c.id !== JESAISPLUS_BANNER.id).map(c => c.id))).toBe(false);
    expect(canEquipCosmetic(JESAISPLUS_BANNER.id,"banner",[JESAISPLUS_BANNER.id])).toBe(true);
    expect(canEquipCosmetic(JESAISPLUS_BANNER.id,"frame",[JESAISPLUS_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",[JESAISPLUS_BANNER.id])).toBe(false);
  });
  it("resolves the saved Jesaisplus banner for friends", () => {
    expect(savedProfileBanner("solar",JESAISPLUS_BANNER.id,1,null).className).toContain("profile-banner-jesaisplus_kirua");
  });
});
