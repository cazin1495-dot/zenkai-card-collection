import { describe, expect, it } from "vitest";
import { DAI_BANNERS, EXCLUSIVE_BANNERS, IKEA_BANNER, isDaiBanner, isExclusiveBanner } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, canEquipCosmetic, getProfileCosmetic } from "./profile-cosmetics";
import { savedProfileBanner } from "./profile-appearance";
describe("Ikea exclusive banner", () => {
  it("keeps personal grants distinct from Dai and progression", () => {
    expect(DAI_BANNERS).toHaveLength(4);
    expect(EXCLUSIVE_BANNERS).toHaveLength(10);
    expect(isDaiBanner(IKEA_BANNER.id)).toBe(false);
    expect(isExclusiveBanner(IKEA_BANNER.id)).toBe(true);
    expect([...PROFILE_COSMETICS, ...ADVENT_EQUIPMENT].some(c => String(c.id) === IKEA_BANNER.id)).toBe(false);
    expect(getProfileCosmetic(IKEA_BANNER.id)).toEqual(IKEA_BANNER);
  });
  it("only accepts the granted banner in the banner slot", () => {
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",[])).toBe(false);
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",DAI_BANNERS.map(c=>c.id))).toBe(false);
    expect(canEquipCosmetic(IKEA_BANNER.id,"banner",[IKEA_BANNER.id])).toBe(true);
    expect(canEquipCosmetic(IKEA_BANNER.id,"frame",[IKEA_BANNER.id])).toBe(false);
    expect(canEquipCosmetic(DAI_BANNERS[0].id,"banner",[IKEA_BANNER.id])).toBe(false);
  });
  it("renders the saved banner for friends without level requirements", () => {
    expect(savedProfileBanner("solar",IKEA_BANNER.id,1,null).className).toContain("profile-banner-ikea_sukuna");
  });
});
