import type { Card } from "./cards";

/** Catalogue exclusif des cartes Duo. */
export const DUO_CARDS: Card[] = [
  {
    id: "duo-shinra-arthur",
    name: "Shinra & Arthur",
    title: "Fire Force · DUO-001",
    series: "Fire Force",
    description: "Le démon aux pieds enflammés et le chevalier du plasma. Deux rivaux aux pouvoirs opposés, unis par leur détermination et leur puissance.",
    rarity: "duo",
    sort_order: 100001,
    category: "shonen",
    role: "protagoniste",
    pack_ids: ["duo"],
    image_url: "/shinra%20et%20arthur.webp",
  },
];

/** Ajoute les Duo au catalogue sans doublons. */
export function withDuoCards(cards: readonly Card[]): Card[] {
  const duoIds = new Set(DUO_CARDS.map((card) => card.id));

  return [
    ...cards.filter((card) => !duoIds.has(card.id)),
    ...DUO_CARDS,
  ];
}
