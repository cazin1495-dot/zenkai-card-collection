import type { BaseRarity } from "./cards";

export type DivineBooster =
  | "divin_1"
  | "divin_2"
  | "divin_3"
  | "divin_ultime";

export const DIVINE_TRANSCEND_RATES: Record<DivineBooster, number> = {
  divin_1: 0.1,
  divin_2: 0.2,
  divin_3: 0.5,
  divin_ultime: 1,
};

export function divineDropRates(
  booster: DivineBooster
): Record<BaseRarity, number> {
  const transcend = DIVINE_TRANSCEND_RATES[booster];

  return {
    commune: 44.05 - transcend,
    non_commune: 31.5,
    rare: 17.5,
    epique: 5,
    legendaire: 1.6,
    mythique: 0.35,
    transcendance: transcend,
    duo: 0,
    secrete: 0,
  };
}

export function divineRarityFromRoll(
  roll: number,
  booster: DivineBooster
): BaseRarity {
  const t = DIVINE_TRANSCEND_RATES[booster];

  if (roll >= 100 - t) return "transcendance";
  if (roll >= 99.65 - t) return "mythique";
  if (roll >= 98.05 - t) return "legendaire";
  if (roll >= 93.05 - t) return "epique";
  if (roll >= 75.55 - t) return "rare";
  if (roll >= 44.05 - t) return "non_commune";

  return "commune";
}
