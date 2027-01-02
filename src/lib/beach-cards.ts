import type { Card } from "./cards";

export type BeachOffer = { card: Card; priceZen: number };

/** Vitrine locale. Le serveur reste seul autorise a fixer le prix et a valider un achat. */
export const BEACH_OFFERS: readonly BeachOffer[] = [
  {
    "card": {
      "id": "plage-001",
      "name": "Portgas D. Ace",
      "title": "One Piece · PLAGE-001",
      "series": "One Piece",
      "description": "Portgas D. Ace dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120001,
      "pack_ids": [],
      "image_url": "/plage-ace.webp"
    },
    "priceZen": 7500
  },
  {
    "card": {
      "id": "plage-002",
      "name": "Benimaru Shinmon",
      "title": "Fire Force · PLAGE-002",
      "series": "Fire Force",
      "description": "Benimaru Shinmon dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120002,
      "pack_ids": [],
      "image_url": "/plage-benimaru.webp"
    },
    "priceZen": 5000
  },
  {
    "card": {
      "id": "plage-003",
      "name": "Levi Ackerman",
      "title": "L'Attaque des Titans · PLAGE-003",
      "series": "L'Attaque des Titans",
      "description": "Levi Ackerman dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120003,
      "pack_ids": [],
      "image_url": "/plage-levi.webp"
    },
    "priceZen": 7500
  },
  {
    "card": {
      "id": "plage-004",
      "name": "Enjin",
      "title": "Gachiakuta · PLAGE-004",
      "series": "Gachiakuta",
      "description": "Enjin dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120004,
      "pack_ids": [],
      "image_url": "/plage-enjin.webp"
    },
    "priceZen": 5000
  },
  {
    "card": {
      "id": "plage-005",
      "name": "C-18",
      "title": "Dragon Ball · PLAGE-005",
      "series": "Dragon Ball",
      "description": "C-18 dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120005,
      "pack_ids": [],
      "image_url": "/plage-c18.webp"
    },
    "priceZen": 6500
  },
  {
    "card": {
      "id": "plage-006",
      "name": "Erza Scarlet",
      "title": "Fairy Tail · PLAGE-006",
      "series": "Fairy Tail",
      "description": "Erza Scarlet dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120006,
      "pack_ids": [],
      "image_url": "/plage-erza.webp"
    },
    "priceZen": 6500
  },
  {
    "card": {
      "id": "plage-007",
      "name": "Mitsuri Kanroji",
      "title": "Demon Slayer · PLAGE-007",
      "series": "Demon Slayer",
      "description": "Mitsuri Kanroji dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120007,
      "pack_ids": [],
      "image_url": "/plage-mitsuri.webp"
    },
    "priceZen": 6000
  },
  {
    "card": {
      "id": "plage-008",
      "name": "Tsunade",
      "title": "Naruto · PLAGE-008",
      "series": "Naruto",
      "description": "Tsunade dans une édition exclusive Plage de Zenkai.",
      "rarity": "mythique",
      "category": "shonen",
      "role": "protagoniste",
      "sort_order": 120008,
      "pack_ids": [],
      "image_url": "/plage-tsunade.webp"
    },
    "priceZen": 6500
  }
];

export function isBeachCardId(id: string): boolean {
  return /^plage-00[1-8]$/.test(id);
}
