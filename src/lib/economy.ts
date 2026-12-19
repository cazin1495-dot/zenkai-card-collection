import type { BaseRarity } from "./cards";
export const BOOSTER_COST = 100;
export const INITIAL_COINS = 500;
export const MAX_LEVEL = 350;
export const RECYCLE_MULTIPLIERS: Record<BaseRarity, number> = { commune: 0.1, non_commune: 0.25, rare: 0.5, epique: 1.5, legendaire: 4, mythique: 10, transcendance: 50, duo: 0, secrete: 0 };
export function recycleValue(rarity: BaseRarity, popularity: number) { return Math.ceil(RECYCLE_MULTIPLIERS[rarity] * Math.max(1, Math.min(100, popularity))); }
export function xpRequired(level: number) { return level * 150 + (level - 1) ** 2 * 50; }
export const MILESTONES = [
  // L'ascension
  [15, "Initié", "300 Zen · Booster Rare"],
  [30, "Guerrier Éveillé", "500 Zen · Booster Épique · Cadre Argent"],
  [45, "Chasseur d'Élite", "750 Zen · 2 Boosters Épiques · +1 slot Vitrine"],
  [60, "Maître du Ki", "1 000 Zen · Booster Légendaire"],
  [75, "Super Guerrier", "1 Sceau Mythique · Cadre Or"],
  [90, "Légende Vivante", "1 500 Zen · 2 Boosters Légendaires · +1 slot Vitrine"],
  [105, "Héros Transcendé", "2 000 Zen · Bannière personnalisable image/GIF"],
  [120, "Demi-Dieu", "1 Sceau Mythique · Aura de profil"],
  [135, "Seigneur Cosmique", "2 500 Zen · 1 Booster Divin I"],
  [150, "Divinité Zenkai", "3 000 Zen · 2 Boosters Divins I · Couronne · Aura cosmique · Bannière exclusive"],

  // L'éveil divin
  [165, "Élu des Dieux", "2 000 Zen · 2 Boosters Légendaires"],
  [180, "Gardien Céleste", "2 500 Zen · 1 Booster Divin I · Cadre céleste"],
  [195, "Guerrier de l'Infini", "2 500 Zen · 1 Booster Divin II"],
  [210, "Empereur Astral", "3 000 Zen · +1 slot Vitrine"],
  [225, "Maître des Dimensions", "3 000 Zen · 2 Sceaux Mythiques"],
  [240, "Souverain Éternel", "3 500 Zen · Aura astrale"],

  // L'ascension cosmique
  [255, "Titan de l'Univers", "4 000 Zen · 2 Boosters Divins II"],
  [270, "Dieu du Multivers", "4 500 Zen · Bannière animée exclusive"],
  [285, "Absolu Céleste", "4 500 Zen · 1 Booster Divin III · Cadre cosmique"],
  [300, "Créateur des Mondes", "5 000 Zen · 2 Boosters Divins III · Couronne céleste"],

  // La puissance ultime
  [315, "Monarque de l'Infini", "5 000 Zen · +1 slot Vitrine · Aura divine"],
  [330, "Entité Primordiale", "6 000 Zen · 1 Booster Divin Ultime"],
  [345, "Omnipotence", "7 500 Zen · Cadre ultime · Bannière exclusive"],
  [350, "Zenkai Ultime", "10 000 Zen · 3 Boosters Divins Ultimes · Couronne ultime · Aura ultime · Bannière Zenkai Ultime"],
] as const;
export const REWARD_LABELS: Record<string, string> = { rare: "Booster Rare", epique: "Booster Épique", legendaire: "Booster Légendaire", sceau_mythique: "Sceau Mythique", sceau_transcendance: "Sceau Transcendance", sceau_duo: "Sceau Duo", divin_mythique: "Booster Divin Mythique", divin_transcendance: "Booster Divin · Transcendance 0,04 %" };