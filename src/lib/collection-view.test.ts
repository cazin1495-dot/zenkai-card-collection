import { availableCollectionCounts, collectionFormKey } from "./collection-view";
import { describe, expect, it } from "vitest";
import { collectionEntries, filterCollectionOwnership, sortCollectionEntries } from "./collection-view";
import { normalizeCatalogCard, type Card } from "./cards";

function card(id: string, rarity: Card["rarity"]): Card {
  return { id, name: id, title: "", description: "", rarity, sort_order: 0 };
}

describe("collection view", () => {
  it("separates the updated base rarity from an already awakened copy", () => {
    const nami = normalizeCatalogCard({ ...card("nami", "rare"), name: "Nami" });
    const entries = collectionEntries([nami], [
      { card_id: "nami", obtained_at: "2025-01-01", transcended: false },
      { card_id: "nami", obtained_at: "2025-01-02", transcended: true },
    ], new Set());
    expect(entries.map((entry) => [entry.rarity, entry.count])).toEqual([
      ["mythique", 1], ["transcendance", 1],
    ]);
  });
  it("separates base, awakened and custom forms while retaining copy counts and dates", () => {
    const cards = [card("goku", "mythique"), card("custom", "mythique"), card("missing", "rare")];
    const copies = [
      { card_id: "goku", obtained_at: "2025-01-03T00:00:00Z", transcended: false },
      { card_id: "goku", obtained_at: "2025-01-01T00:00:00Z", transcended: true },
      { card_id: "goku", obtained_at: "2025-01-02T00:00:00Z", transcended: false },
      { card_id: "custom", obtained_at: "2025-01-04T00:00:00Z", transcended: false },
    ];
    const entries = collectionEntries(cards, copies, new Set(["custom"]));
    expect(entries.map((entry) => [entry.card.id, entry.rarity, entry.count])).toEqual([
      ["goku", "mythique", 2],
      ["goku", "transcendance", 1],
      ["custom", "transcendance", 1],
      ["missing", "rare", 0],
    ]);
    expect(sortCollectionEntries(entries, "recent").map((entry) => entry.card.id)).toEqual([
      "custom",
      "goku",
      "goku",
      "missing",
    ]);
    expect(sortCollectionEntries(entries, "duplicates").map((entry) => entry.count)).toEqual([
      2, 1, 1, 0,
    ]);
  });

  it("sorts the entire catalogue in both rarity directions", () => {
    const cards = [
      card("rare", "rare"),
      card("common", "commune"),
      card("epic", "epique"),
      card("mythic", "mythique"),
      card("legendary", "legendaire"),
      card("uncommon", "non_commune"),
      card("custom", "mythique"),
    ];
    const entries = collectionEntries(cards, [], new Set(["custom"]));
    expect(sortCollectionEntries(entries, "rarest").map((entry) => entry.rarity)).toEqual([
      "transcendance",
      "mythique",
      "legendaire",
      "epique",
      "rare",
      "non_commune",
      "commune",
    ]);
    expect(sortCollectionEntries(entries, "commonest").map((entry) => entry.rarity)).toEqual([
      "commune",
      "non_commune",
      "rare",
      "epique",
      "legendaire",
      "mythique",
      "transcendance",
    ]);
  });

  it("sorts owned forms first and orders each ownership group by effective rarity", () => {
    const cards = [
      card("common-owned", "commune"),
      card("mythic-missing", "mythique"),
      card("legendary-owned", "legendaire"),
      card("rare-missing", "rare"),
      card("awakened", "rare"),
    ];
    const copies = [
      { card_id: "common-owned", obtained_at: "2025-01-03", transcended: false },
      { card_id: "common-owned", obtained_at: "2025-01-04", transcended: false },
      { card_id: "legendary-owned", obtained_at: "2025-01-01", transcended: false },
      { card_id: "awakened", obtained_at: "2025-01-02", transcended: true },
    ];
    const entries = collectionEntries(cards, copies, new Set());
    expect(sortCollectionEntries(entries, "owned-rarest").map((entry) => entry.card.id)).toEqual([
      "awakened", "legendary-owned", "common-owned", "mythic-missing", "rare-missing",
    ]);
  });

  it("breaks rarity ties by popularity and ranks value using effective copy rarity", () => {
    const cards = [
      { ...card("less-popular", "rare"), popularity: 1000 },
      { ...card("popular", "rare"), popularity: 32000 },
      card("evolved", "commune"),
    ];
    const entries = collectionEntries(cards, [
      { card_id: "evolved", obtained_at: "2025-01-01", transcended: true },
    ], new Set());
    expect(sortCollectionEntries(entries, "rarest").map((entry) => entry.card.id)).toEqual([
      "evolved", "popular", "less-popular",
    ]);
    expect(sortCollectionEntries(entries, "commonest").map((entry) => entry.card.id)).toEqual([
      "popular", "less-popular", "evolved",
    ]);
    expect(sortCollectionEntries(entries, "value").map((entry) => entry.card.id)).toEqual([
      "evolved", "popular", "less-popular",
    ]);
  });
});

describe("Affichage des cartes possedees", () => {
  const catalogue = [
    card("noel-001", "mythique"),
    card("noel-002", "mythique"),
    card("test-duo", "duo"),
    card("test-rare", "rare"),
  ];

  const copies = [
    {
      card_id: "noel-001",
      obtained_at: "2026-12-05",
      transcended: false,
    },
  ];

  const entries = collectionEntries(
    catalogue, copies, new Set()
  );

  it("affiche uniquement la carte possedee par defaut", () => {
    expect(
      filterCollectionOwnership(entries, false)
        .map(entry => entry.card.id)
    ).toEqual(["noel-001"]);
  });

  it("masque les Duo non possedes", () => {
    expect(
      filterCollectionOwnership(
        entries.filter(entry => entry.rarity === "duo"),
        false
      )
    ).toEqual([]);
  });

  it("conserve le catalogue complet sur demande", () => {
    expect(
      filterCollectionOwnership(entries, true)
    ).toHaveLength(4);
  });

  it("conserve les cartes Noel non obtenues dans leur vue", () => {
    const christmas = entries.filter(entry =>
      entry.card.id.startsWith("noel-")
    );

    expect(
      filterCollectionOwnership(christmas, true)
        .map(entry => entry.count)
    ).toEqual([1, 0]);
  });

  it("affiche une collection vide si aucune carte obtenue", () => {
    const empty = collectionEntries(
      catalogue, [], new Set()
    );

    expect(
      filterCollectionOwnership(empty, false)
    ).toEqual([]);
  });
});

describe('available collection counts', () => {
  const copies = [
    { id: 'a', card_id: 'goku', obtained_at: '2026-12-19', transcended: false },
    { id: 'b', card_id: 'goku', obtained_at: '2026-12-19', transcended: false },
    { id: 'c', card_id: 'goku', obtained_at: '2026-12-19', transcended: false },
  ];
  const key = collectionFormKey('goku', false, false);
  it.each([[[], 3], [['a'], 2], [['a', 'b'], 1], [['a', 'b', 'c'], 0]] as const)('subtracts active listings', (locked, expected) => {
    expect(availableCollectionCounts(copies, new Set<string>(locked), new Set()).get(key) ?? 0).toBe(expected);
  });
  it('restores counts after cancellation', () => {
    expect(availableCollectionCounts(copies, new Set(['a']), new Set()).get(key)).toBe(2);
    expect(availableCollectionCounts(copies, new Set(), new Set()).get(key)).toBe(3);
  });
  it('does not subtract a sold copy twice', () => {
    expect(availableCollectionCounts(copies.slice(1), new Set(['a']), new Set()).get(key)).toBe(2);
  });
  it('keeps awakened copies separate', () => {
    const rows = [...copies, { ...copies[0]!, id: 'evolved', transcended: true }];
    const counts = availableCollectionCounts(rows, new Set(['evolved']), new Set());
    expect(counts.get(key)).toBe(3);
    expect(counts.get(collectionFormKey('goku', true, false)) ?? 0).toBe(0);
  });
  it('groups custom transcendances consistently', () => {
    const rows = [...copies, { ...copies[0]!, id: 'custom', transcended: true }];
    const counts = availableCollectionCounts(rows, new Set(['a']), new Set(['goku']));
    expect(counts.size).toBe(1);
    expect(counts.get(collectionFormKey('goku', false, true))).toBe(3);
  });
  it('preserves actual ownership when all copies are listed', () => {
    const entries = collectionEntries([card('goku', 'mythique')], copies, new Set());
    const counts = availableCollectionCounts(copies, new Set(['a', 'b', 'c']), new Set());
    expect(counts.size).toBe(0);
    expect(filterCollectionOwnership(entries, false)[0]?.count).toBe(3);
  });
});
