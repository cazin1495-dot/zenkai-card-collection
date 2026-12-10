import type { Card, CatalogRarity } from "./cards";

export type ChristmasOffer = {
  card: Card & { rarity: CatalogRarity };
  priceZen: number | null;
  onSale: boolean;
};

export const CHRISTMAS_OFFERS: readonly ChristmasOffer[] = [

  {
    card: {
      id: "noel-001",
      name: "Sukuna",
      title: "Jujutsu Kaisen · NOËL-001",
      series: "Jujutsu Kaisen",
      description: "Même le Roi des Fléaux célèbre Noël. Une édition exclusive des fêtes de fin d'année.",
      rarity: "mythique",
      category: "shonen",
      role: "antagoniste",
      sort_order: 110001,
      pack_ids: [],
      image_url: "/noel-001-sukuna-hd.webp",
      popularity: 25000,
    },
    priceZen: 6000,
    onSale: true,
  },


  {
    card: {
      id: "noel-002",
      name: "Monkey D. Luffy",
      title: "One Piece · NOËL-002",
      series: "One Piece",
      description: "Le futur Roi des Pirates célèbre Noël avec son sourire légendaire.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110002,
      pack_ids: [],
      image_url: "/noel-002-luffy-hd.webp",
      popularity: 50000,
    },
    priceZen: 7500,
    onSale: true,
  },


  {
    card: {
      id: "noel-003",
      name: "Izuku Midoriya",
      title: "My Hero Academia · NOËL-003",
      series: "My Hero Academia",
      description: "Deku célèbre Noël dans un paysage enneigé, prêt à partager l'esprit des fêtes.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110003,
      pack_ids: [],
      image_url: "/noel-003-deku-hd.webp",
      popularity: 20000,
    },
    priceZen: 5000,
    onSale: true,
  },


  {
    card: {
      id: "noel-004",
      name: "Satoru Gojo",
      title: "Jujutsu Kaisen · NOËL-004",
      series: "Jujutsu Kaisen",
      description: "Le plus puissant des exorcistes profite d'une nuit hivernale sous les flocons de Noël.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110004,
      pack_ids: [],
      image_url: "/noel-004-gojo-hd.webp",
      popularity: 50000,
    },
    priceZen: 7500,
    onSale: true,
  },


  {
    card: {
      id: "noel-005",
      name: "Tifa Lockhart",
      title: "Final Fantasy VII · NOËL-005",
      series: "Final Fantasy VII",
      description: "Tifa célèbre Noël dans une tenue festive aux couleurs des fêtes.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110005,
      pack_ids: [],
      image_url: "/noel-005-tifa-hd.webp",
      popularity: 35000,
    },
    priceZen: 6500,
    onSale: true,
  },


  {
    card: {
      id: "noel-006",
      name: "Katsuki Bakugo",
      title: "My Hero Academia · NOËL-006",
      series: "My Hero Academia",
      description: "Un Noël explosif en compagnie de Bakugo, dans une tenue exclusive aux couleurs des fêtes.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110006,
      pack_ids: [],
      image_url: "/noel-006-bakugo-hd.webp",
      popularity: 20000,
    },
    priceZen: 5000,
    onSale: true,
  },


  {
    card: {
      id: "noel-007",
      name: "Roronoa Zoro",
      title: "One Piece · NOËL-007",
      series: "One Piece",
      description: "Le sabreur aux trois lames célèbre Noël dans un village enneigé, enveloppé d’une écharpe rouge et de son aura légendaire.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110007,
      pack_ids: [],
      image_url: "/noel-007-sora-hd.webp",
      popularity: 25000,
    },
    priceZen: 6000,
    onSale: true,
  },


  {
    card: {
      id: "noel-008",
      name: "Aerith Gainsborough",
      title: "Final Fantasy VII · NOËL-008",
      series: "Final Fantasy VII",
      description: "Aerith partage la magie de Noël avec un cadeau au pied d'un sapin illuminé.",
      rarity: "mythique",
      category: "shonen",
      role: "protagoniste",
      sort_order: 110008,
      pack_ids: [],
      image_url: "/noel-008-aerith-hd.webp",
      popularity: 35000,
    },
    priceZen: 6500,
    onSale: true,
  },

  // NOEL-001
  // Les cartes seront ajoutees ici avec leur prix.
];

export function isChristmasCardId(id: string): boolean {
  return id.startsWith("noel-");
}

export function withChristmasCards(cards: Card[]): Card[] {
  const result = new Map(
    cards.map(card => [card.id, card])
  );

  for (const offer of CHRISTMAS_OFFERS) {
    result.set(offer.card.id, offer.card);
  }

  return [...result.values()];
}
