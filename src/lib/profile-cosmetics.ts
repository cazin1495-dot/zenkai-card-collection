import { EXCLUSIVE_BANNERS } from "./dai-banners";
import { CHARACTER_PROFILE_AURAS } from "./profile-character-auras";
import { ADVENT_PROFILE_COSMETICS } from "./advent-profile";

export type CosmeticCategory =
  | "frame"
  | "aura"
  | "crown"
  | "banner";

export type ProfileCosmetic = {
  id: string;
  name: string;
  category: CosmeticCategory;
  level: number;
  color: string;
};

export const PROFILE_COSMETICS = [
  { id: "cadre_argent", name: "Cadre Argent", category: "frame", level: 30, color: "#cbd5e1" },
  { id: "cadre_or", name: "Cadre Or", category: "frame", level: 75, color: "#fbbf24" },
  { id: "cadre_celeste", name: "Cadre Céleste", category: "frame", level: 180, color: "#67e8f9" },
  { id: "cadre_cosmique", name: "Cadre Cosmique", category: "frame", level: 285, color: "#c084fc" },
  { id: "cadre_ultime", name: "Cadre Ultime", category: "frame", level: 345, color: "#f0abfc" },

  { id: "aura_profil", name: "Aura de profil", category: "aura", level: 120, color: "#a78bfa" },
  { id: "aura_cosmique", name: "Aura Cosmique", category: "aura", level: 150, color: "#c084fc" },
  { id: "aura_astrale", name: "Aura Astrale", category: "aura", level: 240, color: "#818cf8" },
  { id: "aura_divine", name: "Aura Divine", category: "aura", level: 315, color: "#fde68a" },
  { id: "aura_ultime", name: "Aura Ultime", category: "aura", level: 350, color: "#f0abfc" },

  { id: "couronne", name: "Couronne Royale", category: "crown", level: 150, color: "#fbbf24" },
  { id: "couronne_celeste", name: "Couronne Céleste", category: "crown", level: 300, color: "#67e8f9" },
  { id: "couronne_ultime", name: "Couronne Ultime", category: "crown", level: 350, color: "#f0abfc" },

  { id: "banniere_personnalisable", name: "Bannière personnalisable", category: "banner", level: 105, color: "#94a3b8" },
  { id: "banniere_divinite", name: "Bannière Divinité", category: "banner", level: 150, color: "#c084fc" },
  { id: "banniere_animee_exclusive", name: "Bannière animée exclusive", category: "banner", level: 270, color: "#22d3ee" },
  { id: "banniere_omnipotence", name: "Bannière Omnipotence", category: "banner", level: 345, color: "#fbbf24" },
  { id: "banniere_zenkai_ultime", name: "Bannière Zenkai Ultime", category: "banner", level: 350, color: "#f0abfc" },
] as const satisfies readonly ProfileCosmetic[];

// Separate catalogue: never included in the level-based unlock calculation.
export const ADVENT_EQUIPMENT = ADVENT_PROFILE_COSMETICS
  .filter(item => item.category !== "title")
  .map(item => ({
    id: item.id, name: item.label, category: item.category,
    level: 0, color: item.color, eventDay: item.day,
  }));

// Free character auras are not progression rewards.
export const FREE_CHARACTER_AURA_EQUIPMENT = CHARACTER_PROFILE_AURAS.map(item => ({
  ...item, level: 1, color: "#a78bfa",
}));

export type CosmeticId =
  (typeof PROFILE_COSMETICS)[number]["id"] |
  (typeof ADVENT_EQUIPMENT)[number]["id"] | (typeof EXCLUSIVE_BANNERS)[number]["id"] |
  (typeof FREE_CHARACTER_AURA_EQUIPMENT)[number]["id"];

export type EquippedCosmetics =
  Partial<Record<CosmeticCategory, CosmeticId | undefined>>;

export function getProfileCosmetic(id: string) {
  return PROFILE_COSMETICS.find(item => item.id === id) ??
    ADVENT_EQUIPMENT.find(item => item.id === id) ?? EXCLUSIVE_BANNERS.find(item => item.id === id) ??
    FREE_CHARACTER_AURA_EQUIPMENT.find(item => item.id === id);
}

export function canEquipCosmetic(
  id: string,
  category: CosmeticCategory,
  unlocked: readonly string[]
): boolean {
  const item = getProfileCosmetic(id);

  return item !== undefined
    && item.category === category
    && (unlocked.includes(id) || FREE_CHARACTER_AURA_EQUIPMENT.some(aura => aura.id === id));
}

export function getShowcaseCapacity(extraSlots = 0): number {
  if (!Number.isSafeInteger(extraSlots) || extraSlots < 0) {
    return 8;
  }

  return 8 + Math.min(extraSlots, 4);
}
