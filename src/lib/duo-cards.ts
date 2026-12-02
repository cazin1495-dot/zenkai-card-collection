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

  {
    id: "duo-all-for-one-all-might",
    name: "All For One & All Might",
    title: "My Hero Academia · DUO-002",
    series: "My Hero Academia",
    description: "Le symbole de la paix face au mal absolu. Deux figures légendaires opposées, liées par l'un des affrontements les plus mythiques de My Hero Academia.",
    rarity: "duo",
    sort_order: 100002,
    category: "shonen",
    role: "antagoniste",
    pack_ids: ["duo"],
    image_url: "/duo%20mha.jpg",
  },

  {
    id: "duo-gojo-sukuna",
    name: "Gojo & Sukuna",
    title: "Jujutsu Kaisen · DUO-003",
    series: "Jujutsu Kaisen",
    description: "Le plus puissant des exorcistes face au Roi des Fléaux. Deux puissances légendaires qui repoussent les limites de l'énergie occulte.",
    rarity: "duo",
    sort_order: 100003,
    category: "shonen",
    pack_ids: ["duo"],
    image_url: "/gojo%20et%20sukuna.webp",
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
