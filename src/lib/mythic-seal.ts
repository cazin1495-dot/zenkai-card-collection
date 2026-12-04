import {
  isTranscendanceCatalogCard,
  type Card,
  type PulledCard,
} from "./cards";

export function drawMythicSeal(
  cards: readonly Card[]
): PulledCard {
  const candidates = [...new Map(
    cards
      .filter(card =>
        card.rarity === "mythique" &&
        !isTranscendanceCatalogCard(card)
      )
      .map(card => [card.id, card])
  ).values()];

  if (candidates.length === 0) {
    throw new Error(
      "Aucune carte Mythique disponible pour ce sceau."
    );
  }

  const card = candidates[
    Math.floor(Math.random() * candidates.length)
  ]!;

  return {
    userCardId: `mythic-seal-${crypto.randomUUID()}`,
    card,
  };
}
