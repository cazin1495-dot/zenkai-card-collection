import type { BaseRarity, PulledCard } from "./cards";
import { isTranscendanceCatalogCard } from "./cards";

export type GuaranteedBooster =
  | "rare"
  | "epique"
  | "legendaire";

export const GUARANTEED_RARITIES: Record<
  GuaranteedBooster,
  readonly BaseRarity[]
> = {
  rare: ["rare", "epique", "legendaire", "mythique"],
  epique: ["epique", "legendaire", "mythique"],
  legendaire: ["legendaire", "mythique"],
};

export function isGuaranteedBooster(
  value: unknown
): value is GuaranteedBooster {
  return value === "rare"
    || value === "epique"
    || value === "legendaire";
}

export function meetsRewardGuarantee(
  item: PulledCard,
  booster: GuaranteedBooster
): boolean {
  return item.customTranscendance === true
    || item.transcended === true
    || isTranscendanceCatalogCard(item.card)
    || GUARANTEED_RARITIES[booster].includes(item.card.rarity);
}
