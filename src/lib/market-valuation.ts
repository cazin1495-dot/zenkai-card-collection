/** ZENKAI - Moteur commun de cote dynamique. */

export const MARKET_DAILY_LIMIT = 0.10;
export const MARKET_MIN_PLAYER_BASE = 100;

export function duoPopularity(
  first: number,
  second: number,
): number {
  for (const score of [first, second]) {
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      throw new Error("Popularite invalide");
    }
  }

  return (first + second) / 2;
}

export type MarketValuation = {
  basePrice: number;
  uniqueOwners: number;
  activePlayers: number;
  floorPrice?: number;
};

export function marketTargetPrice({
  basePrice,
  uniqueOwners,
  activePlayers,
  floorPrice = Math.max(1, Math.round(basePrice * 0.25)),
}: MarketValuation): number {
  if (
    !Number.isSafeInteger(basePrice) ||
    !Number.isSafeInteger(floorPrice) ||
    basePrice < 1 ||
    floorPrice < 1 ||
    floorPrice > basePrice
  ) {
    throw new Error("Prix de reference invalide");
  }

  if (
    !Number.isSafeInteger(uniqueOwners) ||
    !Number.isSafeInteger(activePlayers) ||
    uniqueOwners < 0 ||
    activePlayers < uniqueOwners
  ) {
    throw new Error("Statistiques de possession invalides");
  }

  // Stabiliser les prix au lancement du jeu.
  const population = Math.max(
    activePlayers,
    MARKET_MIN_PLAYER_BASE
  );

  const ownershipRate = uniqueOwners / population;

  const scarcity =
    0.25 + 0.75 * Math.exp(-5 * ownershipRate);

  const price = Math.round(basePrice * scarcity);

  return Math.max(
    floorPrice,
    Math.min(basePrice, price)
  );
}

export function nextDailyMarketPrice(
  valuation: MarketValuation,
  previousPrice?: number,
): number {
  const target = marketTargetPrice(valuation);

  if (previousPrice === undefined) {
    return valuation.basePrice;
  }

  const floor = valuation.floorPrice ??
    Math.max(1, Math.round(valuation.basePrice * 0.25));

  if (
    !Number.isSafeInteger(previousPrice) ||
    previousPrice < floor ||
    previousPrice > valuation.basePrice
  ) {
    throw new Error("Cote precedente invalide");
  }

  // Variation maximale quotidienne de 10 %.
  // Minimum de 1 Zen pour les cartes peu couteuses.
  const maxChange = Math.max(
    1,
    Math.floor(previousPrice * MARKET_DAILY_LIMIT)
  );

  return Math.max(
    floor,
    Math.min(
      valuation.basePrice,
      previousPrice + maxChange,
      Math.max(previousPrice - maxChange, target)
    )
  );
}
