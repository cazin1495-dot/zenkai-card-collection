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

  {
    "card": {
      "id": "noel-009",
      "name": "Hinata Hyûga",
      "title": "Naruto · NOËL-009",
      "series": "Naruto",
      "description": "Hinata Hyûga dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110009,
      "pack_ids": [],
      "image_url": "/noel-009-hinata-hd.webp",
      "popularity": 25000
    },
    "priceZen": 6000,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-010",
      "name": "Chifuyu Matsuno",
      "title": "Tokyo Revengers · NOËL-010",
      "series": "Tokyo Revengers",
      "description": "Chifuyu Matsuno dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110010,
      "pack_ids": [],
      "image_url": "/noel-010-chifuyu-hd.webp",
      "popularity": 20000
    },
    "priceZen": 5000,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-011",
      "name": "Ken Kaneki",
      "title": "Tokyo Ghoul · NOËL-011",
      "series": "Tokyo Ghoul",
      "description": "Ken Kaneki dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "seinen",
      "role": "protagoniste",
      "sort_order": 110011,
      "pack_ids": [],
      "image_url": "/noel-011-kaneki-hd.webp",
      "popularity": 50000
    },
    "priceZen": 7500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-012",
      "name": "Nami",
      "title": "One Piece · NOËL-012",
      "series": "One Piece",
      "description": "Nami dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110012,
      "pack_ids": [],
      "image_url": "/noel-012-nami-hd.webp",
      "popularity": 35000
    },
    "priceZen": 6500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-013",
      "name": "Son Goku",
      "title": "Dragon Ball · NOËL-013",
      "series": "Dragon Ball",
      "description": "Son Goku dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110013,
      "pack_ids": [],
      "image_url": "/noel-013-goku-hd.webp",
      "popularity": 50000
    },
    "priceZen": 7500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-014",
      "name": "Noelle Silva",
      "title": "Black Clover · NOËL-014",
      "series": "Black Clover",
      "description": "Noelle Silva dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110014,
      "pack_ids": [],
      "image_url": "/noel-014-noelle-hd.webp",
      "popularity": 20000
    },
    "priceZen": 5000,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-015",
      "name": "Mao Mao",
      "title": "Les Carnets de l’Apothicaire · NOËL-015",
      "series": "Les Carnets de l’Apothicaire",
      "description": "Mao Mao dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "seinen",
      "role": "protagoniste",
      "sort_order": 110015,
      "pack_ids": [],
      "image_url": "/noel-015-maomao-hd.webp",
      "popularity": 35000
    },
    "priceZen": 6500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-016",
      "name": "Kyouko Hori",
      "title": "Horimiya · NOËL-016",
      "series": "Horimiya",
      "description": "Kyouko Hori dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110016,
      "pack_ids": [],
      "image_url": "/noel-016-hori-hd.webp",
      "popularity": 25000
    },
    "priceZen": 6000,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-017",
      "name": "Levi Ackerman",
      "title": "L'Attaque des Titans · NOËL-017",
      "series": "L'Attaque des Titans",
      "description": "Levi Ackerman dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110017,
      "pack_ids": [],
      "image_url": "/noel-017-levi-hd.webp",
      "popularity": 50000
    },
    "priceZen": 7500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-018",
      "name": "Meliodas",
      "title": "Seven Deadly Sins · NOËL-018",
      "series": "Seven Deadly Sins",
      "description": "Meliodas dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110018,
      "pack_ids": [],
      "image_url": "/noel-018-meliodas-hd.webp",
      "popularity": 50000
    },
    "priceZen": 7500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-019",
      "name": "Kakashi Hatake",
      "title": "Naruto · NOËL-019",
      "series": "Naruto",
      "description": "Kakashi Hatake dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110019,
      "pack_ids": [],
      "image_url": "/noel-019-kakashi-hd.webp",
      "popularity": 50000
    },
    "priceZen": 7500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-020",
      "name": "Kirua Zoldyck",
      "title": "Hunter x Hunter · NOËL-020",
      "series": "Hunter x Hunter",
      "description": "Kirua Zoldyck dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110020,
      "pack_ids": [],
      "image_url": "/noel-020-kirua-hd.webp",
      "popularity": 35000
    },
    "priceZen": 6500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-021",
      "name": "Boa Hancock",
      "title": "One Piece · NOËL-021",
      "series": "One Piece",
      "description": "Boa Hancock dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110021,
      "pack_ids": [],
      "image_url": "/noel-021-boa-hancock-hd.webp",
      "popularity": 35000
    },
    "priceZen": 6500,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-022",
      "name": "Lady Nagant",
      "title": "My Hero Academia · NOËL-022",
      "series": "My Hero Academia",
      "description": "Lady Nagant dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110022,
      "pack_ids": [],
      "image_url": "/noel-022-lady-nagant-hd.webp",
      "popularity": 20000
    },
    "priceZen": 5000,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-023",
      "name": "Shoko Nishimiya",
      "title": "Silent Voice · NOËL-023",
      "series": "Silent Voice",
      "description": "Shoko Nishimiya dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shojo",
      "role": "protagoniste",
      "sort_order": 110023,
      "pack_ids": [],
      "image_url": "/noel-023-shoko-nishimiya-hd.webp",
      "popularity": 20000
    },
    "priceZen": 5000,
    "onSale": true
  },

  {
    "card": {
      "id": "noel-024",
      "name": "Shinobu Kocho",
      "title": "Demon Slayer · NOËL-024",
      "series": "Demon Slayer",
      "description": "Shinobu Kocho dans une édition exclusive de Noël.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 110024,
      "pack_ids": [],
      "image_url": "/noel-024-shinobu-hd.webp",
      "popularity": 35000
    },
    "priceZen": 6500,
    "onSale": true
  },

  // NOEL-001
  // Les cartes seront ajoutees ici avec leur prix.
];

export const CHRISTMAS_SWITCH_AT = Date.parse("2026-12-13T23:00:00Z");
export const CHRISTMAS_THIRD_SWITCH_AT = Date.parse("2026-12-20T23:00:00Z");

export function christmasOffersAt(now = Date.now()): readonly ChristmasOffer[] {
  const start = now >= CHRISTMAS_THIRD_SWITCH_AT ? 17 : now >= CHRISTMAS_SWITCH_AT ? 9 : 1;
  return CHRISTMAS_OFFERS.filter(offer => {
    const id = Number(offer.card.id.slice(5));
    return id >= start && id < start + 8;
  });
}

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
