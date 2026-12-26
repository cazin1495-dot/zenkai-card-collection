import { describe, expect, it } from "vitest";
import { bestOpeningBeam, bestOpeningRarity, normalizeOpeningRarity, openingEffects, packSealToken, RARITY_GLOW_CONFIG } from "./pack-opening";

describe("pack seal rarity cues", () => {
  it.each([["Commun", "commune"], ["COMMON", "commune"], ["Peu commun", "non_commune"], ["Uncommon", "non_commune"], ["RARE", "rare"], ["Épique", "epique"], ["EPIC", "epique"], ["Légendaire", "legendaire"], ["Legendary", "legendaire"], ["Mythique", "mythique"], ["MYTHIC", "mythique"]])("normalizes %s", (input, expected) => expect(normalizeOpeningRarity(input)).toBe(expected));
  it("detects maximum across French and English names", () => expect(bestOpeningRarity(["Épique", "common", "MYTHIC", "Rare"])).toBe("mythique"));
  it("falls back to a valid white token for unknown names", () => expect(packSealToken("unknown")).toBe("var(--opening-commune)"));
  it.each(["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as const)("uses the dedicated opening token for %s", (r) => expect(packSealToken(r)).toBe(`var(--opening-${r})`));
  it("detects Mythique regardless of card order", () => expect(bestOpeningRarity(["rare", "mythique", "commune", "epique"])).toBe("mythique"));
  it("ranks Non Commune between Commune and Rare", () => {
    expect(bestOpeningRarity(["commune", "non_commune"])).toBe("non_commune");
    expect(bestOpeningRarity(["non_commune", "rare"])).toBe("rare");
  });
  it("has no rarity before the draw arrives", () => expect(bestOpeningRarity([])).toBeNull());
  it("keeps common openings calm", () => expect(openingEffects("commune")).toEqual({ sparks: 0, rays: 0, jackpot: false, suspense: false }));
  it("gives Rare seam sparks", () => expect(openingEffects("rare").sparks).toBe(8));
  it("gives Épique particles and suspense", () => expect(openingEffects("epique")).toEqual({ sparks: 14, rays: 0, jackpot: false, suspense: true }));
  it("gives Légendaire golden rays and suspense", () => expect(openingEffects("legendaire")).toEqual({ sparks: 0, rays: 7, jackpot: false, suspense: true }));
  it("reserves particle explosion and flash for Mythique", () => expect(openingEffects("mythique")).toEqual({ sparks: 30, rays: 0, jackpot: true, suspense: true }));
  it("uses a separate visual cue for any secret in the Duo pack", () => {
    expect(bestOpeningBeam(["duo", "secrete", "mythique"], "duo")).toBe("duo_secrete");
    expect(bestOpeningBeam(["secrete", "duo"], "duo")).toBe("duo_secrete");
  });
  it("does not announce a Duo Secret without a confirmed secret draw", () => {
    expect(bestOpeningBeam([], "duo")).toBeNull();
    expect(bestOpeningBeam(["duo", "mythique"], "duo")).toBe("duo");
    expect(bestOpeningBeam(["rare", "epique"], "duo")).toBe("epique");
  });
  it.each(["shonen", "zenkai", "protagoniste", "antagoniste"] as const)("keeps classic secret cues in %s", pack => {
    expect(bestOpeningBeam(["secrete", "transcendance"], pack)).toBe("secrete");
  });
  it("keeps the dedicated visual token separate from catalogue rarity", () => {
    expect(packSealToken("duo_secrete")).toBe("var(--opening-duo_secrete)");
    expect(packSealToken("duo")).toBe("var(--opening-duo)");
    expect(packSealToken("secrete")).toBe("var(--opening-secrete)");
    expect(bestOpeningRarity(["secrete", "duo"])).toBe("secrete");
  });
  it("defines a glow for each Supabase card rarity", () => {
    expect(Object.keys(RARITY_GLOW_CONFIG).sort()).toEqual([
      "commune",
      "duo",
      "epique",
      "legendaire",
      "mythique",
      "non_commune",
      "rare",
      "secrete",
      "transcendance",
    ]);
    expect(RARITY_GLOW_CONFIG.secrete).toMatchObject({ effect: "none", flash: false, particles: 0, shake: false });
    expect(RARITY_GLOW_CONFIG.rare.color).toBe("#3b82f6");
    expect(RARITY_GLOW_CONFIG.epique.color).toBe("#a855f7");
    expect(RARITY_GLOW_CONFIG.legendaire.particles).toBeGreaterThan(0);
    expect(RARITY_GLOW_CONFIG.mythique).toMatchObject({ color: "#ef4444", effect: "holographic", flash: true, shake: true });
  });
});
