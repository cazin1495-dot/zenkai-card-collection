import type { BaseRarity } from "./cards";

export const XP_REWARDS = {
  booster: 50,
  recycle: 10,
  album: 1000,
} as const;

export const CARD_DISCOVERY_XP: Record<BaseRarity, number> = {
  commune: 40,
  non_commune: 60,
  rare: 100,
  epique: 200,
  legendaire: 400,
  mythique: 800,
  transcendance: 2500,
  duo: 2500,
  secrete: 10000,
};

export function cardDiscoveryXp(rarity: BaseRarity): number {
  return CARD_DISCOVERY_XP[rarity];
}

export type OpeningXpBreakdown = {
  boosterXp: number;
  discoveryXp: number;
  discoveries: Partial<Record<BaseRarity, number>>;
};
