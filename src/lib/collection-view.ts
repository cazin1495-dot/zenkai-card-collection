import { getCardMarketPrice, rarityRank, type Card, type Rarity } from "./cards";

type Copy = { card_id: string; obtained_at: string; transcended: boolean };
export type CollectionSort = "recent" | "owned-rarest" | "rarest" | "commonest" | "value" | "duplicates";
export type CollectionEntry = {
  card: Card;
  rarity: Rarity;
  count: number;
  latest: number;
  transcended: boolean;
  customTranscendance: boolean;
};

export function collectionEntries(
  cards: Card[],
  copies: readonly Copy[],
  customIds: ReadonlySet<string>,
) {
  const grouped = new Map<string, Copy[]>();
  for (const copy of copies) {
    const group = grouped.get(copy.card_id) ?? [];
    group.push(copy);
    grouped.set(copy.card_id, group);
  }
  return cards.flatMap((card): CollectionEntry[] => {
    const owned = grouped.get(card.id) ?? [];
    const customTranscendance = customIds.has(card.id);
    const entry = (group: Copy[], transcended: boolean): CollectionEntry => ({
      card,
      rarity: transcended || customTranscendance ? "transcendance" : card.rarity,
      count: group.length,
      latest: group.reduce((latest, copy) => {
        const time = Date.parse(copy.obtained_at);
        return Number.isFinite(time) ? Math.max(latest, time) : latest;
      }, -Infinity),
      transcended,
      customTranscendance,
    });
    if (customTranscendance) return [entry(owned, false)];
    const base = owned.filter((copy) => !copy.transcended);
    const awakened = owned.filter((copy) => copy.transcended);
    return [
      ...(base.length || !owned.length ? [entry(base, false)] : []),
      ...(awakened.length ? [entry(awakened, true)] : []),
    ];
  });
}

export function collectionFormKey(cardId: string, transcended: boolean, custom: boolean) {
  return JSON.stringify([cardId, custom ? false : transcended, custom]);
}

export function availableCollectionCounts(copies: readonly (Copy & { id: string })[], lockedIds: ReadonlySet<string>, customIds: ReadonlySet<string>) {
  const counts = new Map<string, number>();
  for (const copy of copies) {
    if (lockedIds.has(copy.id)) continue;
    const key = collectionFormKey(copy.card_id, copy.transcended, customIds.has(copy.card_id));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function sortCollectionEntries(entries: CollectionEntry[], sort: CollectionSort) {
  return [...entries].sort((a, b) => {
    if (sort === "owned-rarest" || sort === "rarest" || sort === "commonest") {
      if (sort === "owned-rarest" && (a.count > 0) !== (b.count > 0)) {
        return a.count > 0 ? -1 : 1;
      }
      const rarity = rarityRank(a.rarity) - rarityRank(b.rarity);
      if (rarity) return sort === "commonest" ? -rarity : rarity;
      return (b.card.popularity ?? 0) - (a.card.popularity ?? 0);
    }
    if (sort === "value") {
      const value = getCardMarketPrice({ ...b.card, rarity: b.rarity }) -
        getCardMarketPrice({ ...a.card, rarity: a.rarity });
      if (value) return value;
      return (b.card.popularity ?? 0) - (a.card.popularity ?? 0);
    }
    if (sort === "duplicates" && a.count !== b.count) return b.count - a.count;
    if (a.latest === b.latest) return 0;
    return a.latest > b.latest ? -1 : 1;
  });
}

export function filterCollectionOwnership(
  entries: CollectionEntry[],
  includeUnowned: boolean,
): CollectionEntry[] {
  return includeUnowned
    ? entries
    : entries.filter(entry => entry.count > 0);
}
