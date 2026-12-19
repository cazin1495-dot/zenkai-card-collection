import { isEventExclusiveCardId } from "./event-card-policy";
import {
  resolveTranscendanceMember,
  TRANSCENDANCE_MARKET_MEMBERS,
} from "./transcendance-market-members";
import { resolveDuoMembers } from "./duo-market-members";
import {
  getCardMarketPrice,
  getCardPopularityFactor,
  isTranscendanceCatalogCard,
  type Card,
} from "./cards";

import { duoPopularity } from "./market-valuation";

export const PREMIUM_MARKET_RANGES = {
  duo: { min: 4000, max: 24000 },
  transcendance: { min: 5000, max: 30000 },
} as const;

const BASE_RARITIES = [
  "commune",
  "non_commune",
  "rare",
  "epique",
  "legendaire",
  "mythique",
] as const;

/** Convertit la popularite existante en score de 0 a 100. */

/** Correspondances avec les personnages iconiques. */
const MARKET_POPULARITY_ALIASES: Readonly<
  Record<string, string | undefined>
> = {
  "al-40": "Monkey D. Luffy",
  "al-62": "Roronoa Zoro",
  "al-127691": "Satoru Gojo",
  "al-88892": "Katsuki Bakugo",
};

export function marketPopularityScore(card: Card): number | null {
  const factor = getCardPopularityFactor({
    ...card,
    name: MARKET_POPULARITY_ALIASES[card.id] ?? card.name,
    rarity: "commune",
  });

  // Ne pas inventer une popularite si elle est inconnue.
  if (!card.popularity && factor === 1) return null;
  if (!Number.isFinite(factor)) return null;

  return Math.min(100, Math.max(
    0, (factor - 1) / 1.4 * 100
  ));
}

function premiumPrice(
  rarity: "duo" | "transcendance",
  score: number,
): number {
  const { min, max } = PREMIUM_MARKET_RANGES[rarity];

  return Math.round(
    (min + (max - min) * score / 100) / 5
  ) * 5;
}

/** Cotes de lancement validees pour les Duo sans membres au catalogue. */
export const DUO_MANUAL_REFERENCE_PRICES: Readonly<Record<string, number | undefined>> = Object.freeze({
  "duo-zero-two-hiro": 20000,
  "duo-joel-ellie": 22000,
  "duo-leon-ada": 20000,
  "duo-roxas-axel": 18000,
  "duo-sora-riku": 22000,
});

export const TRANSCENDANCE_MANUAL_REFERENCE_PRICES: Readonly<Record<string, number | undefined>> = Object.freeze({
  "gogeta-film-z-transcendance": 25000,
  "vegetto-blue-transcendance": 25000,
});

// Secours limite aux Duo explicitement autorisees.
// Ne remplace jamais un score de popularite connu.
const DUO_RARITY_FALLBACK_IDS = new Set([
  "duo-mitsuri-obanai",
  "duo-tanjiro-giyu",
  "duo-zenitsu-nezuko",
  "duo-dialga-palkia",
  "duo-aurore-tiplouf",
  "duo-cornelia-lucario",
  "duo-cynthia-carchacrok",
  "duo-gladio-silvallie",
  "duo-groudon-kyogre",
  "duo-ho-oh-lugia",
  "duo-koraidon-miraidon",
  "duo-lilie-goupix-alola",
  "duo-mew-mewtwo",
  "duo-ondine-togepi",
  "duo-reshiram-zekrom",
  "duo-sacha-pikachu",
  "duo-solgaleo-lunala",
  "duo-xerneas-yveltal",
  "duo-zacian-zamazenta",
]);

function duoMemberScore(duoId: string, member: Card): number | null {
  const score = marketPopularityScore(member);
  if (score !== null || !DUO_RARITY_FALLBACK_IDS.has(duoId)) return score;
  const rank = BASE_RARITIES.findIndex(rarity => rarity === member.rarity);
  return rank >= 0 ? rank * 20 : null;
}

export type MarketReferenceOptions = {
  transcended?: boolean;
  character?: Card;
  duoMembers?: readonly [Card, Card];
  catalog?: readonly Card[];
};

/**
 * Prix de lancement avant application de la rarete
 * reelle dans les collections.
 *
 * null = metadonnees de popularite manquantes.
 */
export function getMarketReferencePrice(
  card: Card,
  options: MarketReferenceOptions = {},
): number | null {
  if (isEventExclusiveCardId(card.id)) return null;

  if (card.rarity === "duo") {
    const manualPrice = DUO_MANUAL_REFERENCE_PRICES[card.id];
    if (typeof manualPrice === "number") return manualPrice;

    const members = options.duoMembers ??
      resolveDuoMembers(
        card.id,
        options.catalog ?? []
      );

    if (!members) return null;

    const [first, second] = members;

    if (first.id === second.id) return null;

    const a = duoMemberScore(card.id, first);
    const b = duoMemberScore(card.id, second);

    if (a === null || b === null) return null;

    return premiumPrice("duo", duoPopularity(a, b));
  }

  if (
    options.transcended ||
    isTranscendanceCatalogCard(card)
  ) {
    const manualPrice = TRANSCENDANCE_MANUAL_REFERENCE_PRICES[card.id];
    if (isTranscendanceCatalogCard(card) && typeof manualPrice === "number") return manualPrice;

    const member = options.character ??
      resolveTranscendanceMember(
        card.id,
        options.catalog ?? []
      );

    if (
      TRANSCENDANCE_MARKET_MEMBERS[card.id] &&
      !member
    ) return null;

    const score = marketPopularityScore(
      member ?? card
    );

    if (score === null) return null;

    const rank = BASE_RARITIES.findIndex(
      rarity => rarity === card.rarity
    );

    // Pour une evolution classique :
    // 80 % popularite et 20 % rarete d'origine.
    const combined = options.transcended &&
      !isTranscendanceCatalogCard(card) &&
      rank >= 0
      ? score * 0.8 + (rank / 5 * 100) * 0.2
      : score;

    return premiumPrice("transcendance", combined);
  }

  // Economie classique conservee.
  return getCardMarketPrice(card);
}
