// Separate from level rewards: only server claim receipts unlock these items.
export const ADVENT_PROFILE_COSMETICS = [
  {
    "category": "frame",
    "id": "noel_2026_flocon",
    "label": "Flocon givré",
    "day": 5,
    "color": "#a5e5ff",
    "asset": "/advent-2026/flocon.svg"
  },
  {
    "category": "title",
    "id": "Gardien de l’Hiver",
    "label": "Gardien de l’Hiver",
    "day": 10,
    "color": "#bae6fd",
    "asset": null
  },
  {
    "category": "banner",
    "id": "noel_2026_nuit",
    "label": "Nuit étoilée de Noël",
    "day": 15,
    "color": "#c4b5fd",
    "asset": "/advent-2026/nuit.svg"
  },
  {
    "category": "frame",
    "id": "noel_2026_couronne",
    "label": "Couronne polaire",
    "day": 20,
    "color": "#86efac",
    "asset": "/advent-2026/couronne.svg"
  },
  {
    "category": "title",
    "id": "Souverain de Noël",
    "label": "Souverain de Noël",
    "day": 25,
    "color": "#fcd34d",
    "asset": null
  },
  {
    "category": "banner",
    "id": "noel_2026_final",
    "label": "Noël Zenkai 2026",
    "day": 25,
    "color": "#fcd34d",
    "asset": "/advent-2026/noel.svg"
  },
  {
    "category": "frame",
    "id": "noel_2026_relique",
    "label": "Relique de Noël",
    "day": 25,
    "color": "#fcd34d",
    "asset": "/advent-2026/relique.svg"
  }
] as const;
export type AdventProfileCosmetic = (typeof ADVENT_PROFILE_COSMETICS)[number];
export type AdventProfileCategory = AdventProfileCosmetic["category"];
export type AdventProfileOwnership = { category: string; id: string };

export function adventProfileCosmetic(category: string, id: string | null | undefined) {
  return ADVENT_PROFILE_COSMETICS.find(item => item.category === category && item.id === id);
}

export function ownsAdventProfileCosmetic(category: string, id: string, owned: readonly AdventProfileOwnership[]) {
  return !!adventProfileCosmetic(category, id) && owned.some(item => item.category === category && item.id === id);
}

export function availableAdventProfileCosmetics(category: AdventProfileCategory, owned: readonly AdventProfileOwnership[]) {
  return ADVENT_PROFILE_COSMETICS.filter(item => item.category === category && ownsAdventProfileCosmetic(category, item.id, owned));
}
