import { isDrawableCard } from "./drawable-cards";
import { getDrawableTranscendances } from "./pack-drop-rates";
import {
  GUARANTEED_RARITIES,
  meetsRewardGuarantee,
  type GuaranteedBooster,
} from "./reward-boosters";
import { divineRarityFromRoll, type DivineBooster } from "./divine-boosters";
import { PITY_LIMIT, CARDS_PER_BOOSTER, inPack, isTranscendanceCatalogCard, rarityFromRoll, type Card, type PackId, type PulledCard } from "./cards";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard, type CustomTranscendanceCard } from "./transcendance-cards";

/** Unpersisted visual-only draws for local guest sessions. */
export function createLocalGuestDraw(
  cards: Card[],
  pack: PackId,
  boosterCount: number,
  customTranscendanceCards: readonly CustomTranscendanceCard[] = CUSTOM_TRANSCENDANCE_CARDS,
  initialPity = 0,
  divineBooster?: DivineBooster,
  guaranteedBooster?: GuaranteedBooster,
): PulledCard[] {


  return drawPackCards(
    cards, pack, boosterCount,
    customTranscendanceCards, initialPity, divineBooster, guaranteedBooster
  );
}

/** Moteur de tirage indépendant du verrou d'activation. */
export function drawPackCards(
  cards: Card[],
  pack: PackId,
  boosterCount: number,
  customTranscendanceCards: readonly CustomTranscendanceCard[] = CUSTOM_TRANSCENDANCE_CARDS,
  initialPity = 0,
  divineBooster?: DivineBooster,
  guaranteedBooster?: GuaranteedBooster,
): PulledCard[] {

  const candidates = [...new Map(cards.filter((card) => isDrawableCard(card) && !isTranscendanceCatalogCard(card) && inPack(card, pack)).map((card) => [card.id, card])).values()];
  if (
    candidates.filter((card) => card.rarity !== "duo").length < CARDS_PER_BOOSTER
  ) return [];

  let drawId = 0;
  const ownedSet = new Set<string>();
  const usedIds = new Set<string>();
  let hasEpiquePlus = false;
  let pityTracker = Math.max(0, Math.floor(initialPity));
  return Array.from({ length: boosterCount }, (_, boosterIndex) => {
    let boosterHasMythic = false;
    let boosterMeetsGuarantee = false;
    const remaining = [...candidates];
    const divineGuarantee = !!divineBooster && pack !== "duo";
    const previousUsedIds = divineGuarantee ? new Set(usedIds) : undefined;
    const boosterDraw: PulledCard[] = Array.from({ length: CARDS_PER_BOOSTER }, (_, cardIndex) => {
      const roll = Math.random() * 100;
      let rarity = divineBooster && pack !== "duo"
        ? divineRarityFromRoll(roll, divineBooster)
        : rarityFromRoll(roll, pack);
     if (
  boosterCount === 10 &&
  boosterIndex === 9 &&
  cardIndex === CARDS_PER_BOOSTER - 1 &&
  !hasEpiquePlus &&
  (rarity === "commune" ||
   rarity === "non_commune" ||
   rarity === "rare")
) {
  rarity = "epique";
}
     if (
  cardIndex === CARDS_PER_BOOSTER - 1 &&
  !boosterHasMythic &&
  pityTracker >= PITY_LIMIT - 1 &&
  rarity !== "transcendance" &&
  rarity !== "duo"
) {
  rarity = "mythique";
}


      let card: Card | undefined;
      let customTranscendance = false;

      if (rarity === "transcendance") {
        const customPool = getDrawableTranscendances(
          pack, customTranscendanceCards
        ).filter(candidate => !usedIds.has(candidate.id));
        const selectedCustom = customPool.length > 0
          ? customPool[Math.floor(Math.random() * customPool.length)]
          : undefined;
        if (selectedCustom) {
          card = customTranscendanceAsCard(selectedCustom);
          customTranscendance = true;
        } else {
          const mythicPool = remaining.filter((candidate) => candidate.rarity === "mythique");
          const safeMythicPool = mythicPool.length > 0 ? mythicPool : remaining;
      card = safeMythicPool[Math.floor(Math.random() * safeMythicPool.length)];
        }
      } else {
        const matchingRarity = remaining.filter((candidate) => candidate.rarity === rarity);
        const pool = matchingRarity.length > 0 ? matchingRarity : remaining.filter((candidate) => candidate.rarity === "commune");
        card = pool[Math.floor(Math.random() * pool.length)]; if (card && ownedSet.has(card.id) && pool.length > 1 && Math.random() < 0.45) { card = pool[Math.floor(Math.random() * pool.length)]; }
      }

      if (!card) {
    const fallbackPool = remaining.filter((candidate) => candidate.rarity !== "duo");
    card = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
  }
  if (!card) throw new Error(`Aucune carte disponible pour le pack ${pack}.`);

  if (
    guaranteedBooster &&
    cardIndex === CARDS_PER_BOOSTER - 1 &&
    !boosterMeetsGuarantee &&
    !meetsRewardGuarantee(
      { userCardId: "", card, customTranscendance },
      guaranteedBooster
    )
  ) {
    const eligible = GUARANTEED_RARITIES[guaranteedBooster];

    let replacement: Card | undefined;

    for (const minimumRarity of eligible) {
      const pool = remaining.filter(
        (candidate) => candidate.rarity === minimumRarity
      );

      if (pool.length > 0) {
        replacement = pool[Math.floor(Math.random() * pool.length)];
        break;
      }
    }

    if (!replacement) {
      throw new Error(
        "Le catalogue ne permet pas de respecter la rareté garantie."
      );
    }

    card = replacement;
    customTranscendance = false;
  }

  // Complete the x10 guarantee using an eligible standard rarity.
  if (
    boosterCount === 10 &&
    boosterIndex === 9 &&
    cardIndex === CARDS_PER_BOOSTER - 1 &&
    !hasEpiquePlus &&
    !customTranscendance &&
    (
      card.rarity === "commune" ||
      card.rarity === "non_commune" ||
      card.rarity === "rare"
    )
  ) {
    for (const guaranteedRarity of [
      "epique", "legendaire", "mythique"
    ] as const) {
      const guaranteedPool = remaining.filter(
        (candidate) => candidate.rarity === guaranteedRarity
      );

      if (guaranteedPool.length > 0) {
        card = guaranteedPool[
          Math.floor(Math.random() * guaranteedPool.length)
        ]!;
        break;
      }
    }
  }


  if (
    customTranscendance ||
    card.rarity === "epique" ||
    card.rarity === "legendaire" ||
    card.rarity === "mythique" ||
    card.rarity === "duo"
  ) {
    hasEpiquePlus = true;
  }

  if (
  card.rarity === "mythique" &&
  !customTranscendance &&
  !isTranscendanceCatalogCard(card)
) {
  boosterHasMythic = true;
}

      if (
        guaranteedBooster &&
        meetsRewardGuarantee(
          { userCardId: "", card, customTranscendance },
          guaranteedBooster
        )
      ) {
        boosterMeetsGuarantee = true;
      }

      usedIds.add(card.id); ownedSet.add(card.id);
      const standardIndex = remaining.findIndex((candidate) => candidate.id === card.id);
      if (standardIndex >= 0) remaining.splice(standardIndex, 1);
      return {
        userCardId: `guest-${Date.now()}-${boosterIndex}-${cardIndex}-${drawId++}`,
        card,
        ...(customTranscendance ? { customTranscendance: true } : {}),
      };
    });

    // Keep all five original rolls, including every actual Transcendance.
    // If needed, upgrade the last standard card, never a Transcendance.
    if (divineGuarantee && !boosterHasMythic) {
      let replaceIndex = boosterDraw.length - 1;
      while (replaceIndex >= 0) {
        const item = boosterDraw[replaceIndex]!;
        if (!item.customTranscendance && !item.transcended &&
            !isTranscendanceCatalogCard(item.card)) break;
        replaceIndex--;
      }

      // Five Transcendances are the sole exception to the Mythic guarantee.
      if (replaceIndex >= 0) {
        const mythics = remaining.filter(candidate => candidate.rarity === "mythique");
        if (!mythics.length) {
          throw new Error("Le catalogue ne permet pas de garantir une carte Mythique.");
        }
        const original = boosterDraw[replaceIndex]!;
        const replacement = mythics[Math.floor(Math.random() * mythics.length)]!;
        boosterDraw[replaceIndex] = { userCardId: original.userCardId, card: replacement };
        if (!previousUsedIds!.has(original.card.id)) {
          usedIds.delete(original.card.id);
          ownedSet.delete(original.card.id);
        }
        usedIds.add(replacement.id);
        ownedSet.add(replacement.id);
        boosterHasMythic = true;
        hasEpiquePlus = true;
      }
    }

    pityTracker = boosterHasMythic
      ? 0
      : Math.min(PITY_LIMIT, pityTracker + 1);
    return boosterDraw;
  }).flat();
}
