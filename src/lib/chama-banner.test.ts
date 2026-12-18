import { describe, expect, it } from "vitest";
import { DAI_BANNERS, DAI_LUFFY_BANNER, IKEA_BANNER, AQUAELLI_BANNER, KOTA_BANNER, CHAMA_BANNER, JESAISPLUS_BANNER, EXCLUSIVE_BANNERS, isExclusiveBanner, isDaiBanner } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Chama Tiplouf exclusive banner", () => {
  it("preserves the historical banners including Chama", () => {
    expect(EXCLUSIVE_BANNERS).toEqual([...DAI_BANNERS,IKEA_BANNER,DAI_LUFFY_BANNER,AQUAELLI_BANNER,KOTA_BANNER,CHAMA_BANNER,JESAISPLUS_BANNER]);
    expect(new Set(EXCLUSIVE_BANNERS.map(c => c.id)).size).toBe(10);
    expect(isDaiBanner(CHAMA_BANNER.id)).toBe(false);
    expect(isExclusiveBanner(CHAMA_BANNER.id)).toBe(true);
    expect([...PROFILE_COSMETICS,...ADVENT_EQUIPMENT].some(c => String(c.id) === CHAMA_BANNER.id)).toBe(false);
    expect(getProfileCosmetic(CHAMA_BANNER.id)).toEqual(CHAMA_BANNER);
  });
  it("requires the specific grant and the banner slot", () => {
    expect(canEquipCosmetic(CHAMA_BANNER.id,"banner",[])).toBe(false);
    expect(canEquipCosmetic(CHAMA_BANNER.id,"banner",EXCLUSIVE_BANNERS.filter(c => c.id !== CHAMA_BANNER.id).map(c => c.id))).toBe(false);
    expect(canEquipCosmetic(CHAMA_BANNER.id,"banner",[CHAMA_BANNER.id])).toBe(true);
    expect(canEquipCosmetic(CHAMA_BANNER.id,"frame",[CHAMA_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",[CHAMA_BANNER.id])).toBe(false);
  });
  it("resolves the saved Chama banner for friends", () => {
    expect(savedProfileBanner("solar",CHAMA_BANNER.id,1,null).className).toContain("profile-banner-chama_tiplouf");
  });
});
