import {
  effectiveDropRate,
  type BaseRarity,
  type PackId,
} from "./cards";
import { isDrawableCard } from "./drawable-cards";
import {
  CUSTOM_TRANSCENDANCE_CARDS,
  customTranscendanceInPack,
  type CustomTranscendanceCard,
} from "./transcendance-cards";

export function getDrawableTranscendances(
  pack: PackId,
  customCards: readonly CustomTranscendanceCard[] =
    CUSTOM_TRANSCENDANCE_CARDS,
): CustomTranscendanceCard[] {
  return customCards.filter(card =>
    isDrawableCard(card) &&
    customTranscendanceInPack(card, pack)
  );
}

export function getPackDropRate(
  rarity: BaseRarity,
  pack: PackId,
  customCards: readonly CustomTranscendanceCard[] =
    CUSTOM_TRANSCENDANCE_CARDS,
): number {
  const rate = effectiveDropRate(rarity, pack);

  if (rarity !== "transcendance" && rarity !== "mythique") {
    return rate;
  }

  if (getDrawableTranscendances(pack, customCards).length) {
    return rate;
  }

  if (rarity === "transcendance") return 0;

  return Math.round(
    (rate + effectiveDropRate("transcendance", pack)) * 100
  ) / 100;
}
