import { describe, expect, it } from "vitest";
import { savedProfileBanner, savedProfileCosmetic, savedProfileFrame } from "./profile-appearance";
import { DEFAULT_CUSTOM_BANNER, customBannerGradient } from "./profile-banner";

describe("Saved profile appearance", () => {
  it("preserves every classic frame and rejects unknown classes", () => {
    for (const id of ["steel", "solar", "imperial", "rainbow"]) {
      expect(savedProfileFrame(id, undefined, 1).className).toBe(`profile-frame-${id}`);
    }
    expect(savedProfileFrame("unknown", undefined, 1).className).toBe("profile-frame-steel");
    expect(savedProfileFrame("rainbow", undefined, 1).sparkle).toBe(true);
  });
  it("checks progression level and equipment category", () => {
    expect(savedProfileFrame("solar", "cadre_or", 74).className).toBe("profile-frame-solar");
    expect(savedProfileFrame("solar", "cadre_or", 75).className).toContain("profile-frame-cadre_or");
    expect(savedProfileCosmetic("frame", "banniere_divinite", 350)).toBeUndefined();
  });
  it("renders saved Advent frames without a level requirement", () => {
    for (const id of ["noel_2026_flocon", "noel_2026_couronne", "noel_2026_relique"]) {
      expect(savedProfileFrame("rainbow", id, 1)).toEqual({ className: `profile-frame-progression profile-frame-${id}`, sparkle: false });
    }
    expect(savedProfileCosmetic("frame", "noel_2026_nuit", 350)).toBeUndefined();
  });
  it("preserves classic and progression banners", () => {
    expect(savedProfileBanner("imperial", undefined, 1, null).className).toContain("from-violet-800");
    expect(savedProfileBanner("solar", "banniere_divinite", 150, null).className).toContain("profile-banner-banniere_divinite");
    expect(savedProfileBanner("solar", "banniere_divinite", 1, null).className).not.toContain("profile-progression-banner");
  });
  it("uses the custom gradient and pattern only for the equipped custom banner", () => {
    const custom = savedProfileBanner("solar", "banniere_personnalisable", 105, DEFAULT_CUSTOM_BANNER);
    expect(custom.gradient).toBe(customBannerGradient(DEFAULT_CUSTOM_BANNER));
    expect(custom.pattern).toBe(DEFAULT_CUSTOM_BANNER.pattern);
    expect(savedProfileBanner("solar", undefined, 350, DEFAULT_CUSTOM_BANNER).gradient).toBeUndefined();
  });
  it("preserves both saved Advent banners", () => {
    for (const id of ["noel_2026_nuit", "noel_2026_final"]) {
      expect(savedProfileBanner("solar", id, 1, null).className).toContain(`profile-banner-${id}`);
    }
  });
});

describe("Saved character auras", () => {
  it.each(["aura_goku_ultra_instinct", "aura_sukuna_energie_maudite", "aura_ichigo_bankai", "aura_naruto_kyubi", "aura_sasuke_susanoo", "aura_shoto_phosphore", "aura_izuku_one_for_all", "aura_katsuki_explosion"])("renders %s at level 1 only as an aura", id => {
    expect(savedProfileCosmetic("aura", id, 1)?.id).toBe(id);
    expect(savedProfileCosmetic("frame", id, 350)).toBeUndefined();
  });
});
