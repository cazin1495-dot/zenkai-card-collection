import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { resolveCardIllustration } from "@/components/AnimeCard";
import { createCatalogueSearch } from "@/lib/catalogue-search";
import { isEventExclusiveCardId } from "@/lib/event-card-policy";
import { isTranscendanceCatalogCard, type Card } from "@/lib/cards";
import { getMarketReferencePrice } from "@/lib/market-reference";
import { marketQuoteKey, type Quote } from "@/lib/market-quotes";

export type TradeCopy = {
  id: string;
  card_id: string;
  transcended?: boolean;
  custom_transcendence?: boolean;
  customTranscendance?: boolean;
};

export function tradeCopyAllowed(copy: TradeCopy, card?: Card) {
  return !!card &&
    !isEventExclusiveCardId(copy.card_id) &&
    !copy.transcended &&
    !copy.custom_transcendence &&
    !copy.customTranscendance &&
    !isTranscendanceCatalogCard(card);
}

export function tradeReference(
  card: Card,
  catalog: readonly Card[],
  quotes?: ReadonlyMap<string, Quote>
): number | null {
  const quote = quotes?.get(marketQuoteKey(card));
  const price = quote
    ? quote.current_price
    : getMarketReferencePrice(card, { catalog });

  return price !== null && Number.isSafeInteger(price) && price > 0
    ? price : null;
}

export function tradeCopyCounts(
  copies: readonly TradeCopy[],
  byId: ReadonlyMap<string, Card>
) {
  const counts = new Map<string, number>();
  for (const copy of copies) {
    if (!tradeCopyAllowed(copy, byId.get(copy.card_id))) continue;
    counts.set(copy.card_id, (counts.get(copy.card_id) ?? 0) + 1);
  }
  return counts;
}

export function tradeSideTotal(
  ids: readonly string[],
  copies: readonly TradeCopy[],
  references: ReadonlyMap<string, number | null>,
  coins: string
): number | null {
  let total = Number(coins);
  if (!Number.isSafeInteger(total) || total < 0) return null;

  const byCopy = new Map(copies.map(copy => [copy.id, copy]));

  for (const id of ids) {
    const copy = byCopy.get(id);
    const value = copy ? references.get(copy.card_id) : null;
    if (value == null) return null;
    total += value;
    if (!Number.isSafeInteger(total)) return null;
  }

  return total;
}

export function tradeLastCards(
  ids: readonly string[],
  copies: readonly TradeCopy[],
  byId: ReadonlyMap<string, Card>
) {
  const counts = tradeCopyCounts(copies, byId);
  const selectedIds = new Set(ids);
  const selectedCounts = tradeCopyCounts(
    copies.filter(copy => selectedIds.has(copy.id)), byId
  );

  return Array.from(selectedCounts.entries())
    .filter(([id, count]) => count >= (counts.get(id) ?? 0))
    .map(([id]) => byId.get(id)?.name ?? id);
}

type Props = {
  copies: readonly TradeCopy[];
  catalog: readonly Card[];
  byId: ReadonlyMap<string, Card>;
  references: ReadonlyMap<string, number | null>;
  selected: readonly string[];
  onToggle: (id: string) => void;
  busy?: boolean;
  ownCounts?: ReadonlyMap<string, number>;
  side: "my" | "friend";
};

export function TradeCardPicker({
  copies, catalog, byId, references,
  selected, onToggle, busy, ownCounts, side
}: Props) {
  const [search, setSearch] = useState("");
  const [rarity, setRarity] = useState("all");
  const [sort, setSort] = useState("name");
  const [doubles, setDoubles] = useState(false);
  const [ownership, setOwnership] = useState<"all" | "owned" | "missing">("all");
  const [limit, setLimit] = useState(30);

  const counts = useMemo(
    () => tradeCopyCounts(copies, byId),
    [copies, byId]
  );

  const rows = useMemo(() => {
    const matches = createCatalogueSearch(
      search, catalog.map(card => card.series ?? "")
    );

    return copies.flatMap(copy => {
      const card = byId.get(copy.card_id);
      if (!card || !tradeCopyAllowed(copy, card)) return [];

      const count = counts.get(copy.card_id) ?? 0;
      if (doubles && count < 2) return [];
      if (side === "friend" && ownCounts && ownership !== "all") {
        const owned = (ownCounts.get(card.id) ?? 0) > 0;
        if (owned !== (ownership === "owned")) return [];
      }
      if (rarity !== "all" && card.rarity !== rarity) return [];
      if (!matches(card.series ?? "", card.name, card.title)) return [];

      return [{
        copy, card, count,
        price: references.get(card.id) ?? null,
      }];
    }).sort((a, b) => {
      if (sort !== "name") {
        if (a.price === null && b.price !== null) return 1;
        if (b.price === null && a.price !== null) return -1;

        if (a.price !== null && b.price !== null) {
          const diff = sort === "desc"
            ? b.price - a.price
            : a.price - b.price;
          if (diff) return diff;
        }
      }

      return a.card.name.localeCompare(b.card.name, "fr");
    });
  }, [copies, byId, catalog, counts, references,
      search, rarity, sort, doubles, ownership, ownCounts, side]);

  const label = side === "my" ? "ma collection" : "collection amie";

  return (
    <div className="space-y-2">
      <Input
        aria-label={`Rechercher dans ${label}`}
        placeholder="Personnage ou animé..."
        value={search}
        onChange={event => {
          setSearch(event.target.value);
          setLimit(30);
        }}
      />

      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={doubles}
          onChange={event => {
            setDoubles(event.target.checked);
            setLimit(30);
          }}
        />
        Doubles uniquement
      </label>

      {side === "friend" && ownCounts && (
        <select
          aria-label="Possession - collection amie"
          value={ownership}
          onChange={event => {
            const value = event.target.value;
            setOwnership(value === "owned" || value === "missing" ? value : "all");
            setLimit(30);
          }}
          className="w-full min-w-0 rounded-lg border bg-background p-2 text-xs"
        >
          <option value="all">Toutes les cartes</option>
          <option value="owned">Déjà possédées</option>
          <option value="missing">Non possédées</option>
        </select>
      )}

      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label={`Rareté - ${label}`}
          value={rarity}
          onChange={event => {
            setRarity(event.target.value);
            setLimit(30);
          }}
          className="min-w-0 rounded-lg border bg-background p-2 text-xs"
        >
          <option value="all">Toutes les raretés</option>
          <option value="commune">Commune</option>
          <option value="non_commune">Peu commune</option>
          <option value="rare">Rare</option>
          <option value="epique">Épique</option>
          <option value="legendaire">Légendaire</option>
          <option value="mythique">Mythique</option>
          <option value="duo">Duo</option>
        </select>

        <select
          aria-label={`Tri - ${label}`}
          value={sort}
          onChange={event => {
            setSort(event.target.value);
            setLimit(30);
          }}
          className="min-w-0 rounded-lg border bg-background p-2 text-xs"
        >
          <option value="name">Nom A-Z</option>
          <option value="desc">Valeur décroissante</option>
          <option value="asc">Valeur croissante</option>
        </select>
      </div>

      <p className="text-xs text-muted-foreground">
        {rows.length} exemplaire(s) affichable(s).
        Les filtres conservent la sélection.
      </p>

      <div className="max-h-[42dvh] space-y-1.5 overflow-y-auto overscroll-contain">
        {rows.slice(0, limit).map(({copy, card, count, price}) => {
          const art = resolveCardIllustration(card);
          const active = selected.includes(copy.id);
          const owned = ownCounts?.get(card.id) ?? 0;

          return (
            <button
              type="button"
              key={copy.id}
              disabled={busy}
              aria-pressed={active}
              onClick={() => onToggle(copy.id)}
              className={`flex w-full items-center gap-2 rounded-lg border p-2 text-left ${
                active
                  ? "border-primary bg-primary/15"
                  : "hover:bg-muted/30"
              }`}
            >
              {art ? (
                <img
                  src={art}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-16 w-12 shrink-0 rounded object-cover"
                />
              ) : (
                <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded bg-muted text-xs">
                  Carte
                </span>
              )}

              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{card.name}</span>
                <span className="block text-xs text-muted-foreground">{card.series}</span>
                <span className="block text-xs text-amber-400">{card.rarity}</span>
                <span className="block text-xs">
                  {count} exemplaire(s) visible(s) · {Math.max(0, count - 1)} double(s)
                </span>
                {ownCounts && (
                  <span className={`block text-xs ${owned > 0 ? "text-muted-foreground" : "text-emerald-400"}`}>
                    {owned > 0
                      ? `Déjà possédée : ${owned}`
                      : "Nouvelle carte pour toi"}
                  </span>
                )}
              </span>

              <span className="shrink-0 text-right">
                <span className="block text-xs font-bold text-amber-400">
                  {price === null
                    ? "Indisponible"
                    : `${price.toLocaleString("fr-FR")} Zen`}
                </span>
                {active && <span className="text-xs text-emerald-400">Sélectionnée ✓</span>}
              </span>
            </button>
          );
        })}

        {rows.length === 0 && (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Aucune carte ne correspond aux filtres.
          </p>
        )}

        {rows.length > limit && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setLimit(value => value + 30)}
          >
            Afficher plus de cartes
          </Button>
        )}
      </div>
    </div>
  );
}
