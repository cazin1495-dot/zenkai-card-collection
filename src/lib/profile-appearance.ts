import { EXCLUSIVE_BANNERS } from "./dai-banners";
import { PROFILE_COSMETICS, ADVENT_EQUIPMENT, FREE_CHARACTER_AURA_EQUIPMENT, type CosmeticCategory } from "./profile-cosmetics";
import { DEFAULT_CUSTOM_BANNER, customBannerGradient, type CustomBanner } from "./profile-banner";
import { PROFILE_BANNERS } from "./subscription-profile";

// Only use with server-saved profile settings, never with an unsaved draft.
export function savedProfileCosmetic(category: CosmeticCategory, id: string | undefined, level: number) {
  return PROFILE_COSMETICS.find(item =>
    item.id === id && item.category === category && item.level <= level
  ) ?? ADVENT_EQUIPMENT.find(item => item.id === id && item.category === category) ??
    EXCLUSIVE_BANNERS.find(item => item.id === id && item.category === category) ??
    FREE_CHARACTER_AURA_EQUIPMENT.find(item => item.id === id && item.category === category && item.level <= level);
}

export function savedProfileFrame(frame: string, equipped: string | undefined, level: number) {
  const special = savedProfileCosmetic("frame", equipped, level);
  const classic = ["steel", "solar", "imperial", "rainbow"].includes(frame) ? frame : "steel";
  return {
    className: special
      ? `profile-frame-progression profile-frame-${special.id}`
      : `profile-frame-${classic}`,
    sparkle: !special && classic === "rainbow",
  };
}

export function savedProfileBanner(banner: string, equipped: string | undefined, level: number, custom: CustomBanner | null | undefined) {
  const special = savedProfileCosmetic("banner", equipped, level);
  const base = PROFILE_BANNERS.find(item => item.id === banner && item.tier === "free") ?? PROFILE_BANNERS[0];
  const selectedCustom = special?.id === "banniere_personnalisable" ? custom ?? DEFAULT_CUSTOM_BANNER : undefined;
  return {
    className: special
      ? `profile-progression-banner profile-banner-${special.id}`
      : `bg-gradient-to-br ${base.className}`,
    gradient: selectedCustom ? customBannerGradient(selectedCustom) : undefined,
    pattern: selectedCustom?.pattern,
  };
}
