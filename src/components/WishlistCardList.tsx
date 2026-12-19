import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  displayRarity,
  resolveCardIllustration,
} from "@/components/AnimeCard";
import { createCatalogueSearch } from "@/lib/catalogue-search";
import {
  RARITY,
  RARITY_ORDER,
  rarityRank,
  type Card,
} from "@/lib/cards";

const PAGE_SIZE = 30;

type Props = {
  catalog: readonly Card[];
  cardIds: readonly string[];
  mode: "add" | "remove" | "view";
  busy?: boolean;
  onChange?: (cardId: string, wanted: boolean) => void;
};

export function WishlistCardList({
  catalog,
  cardIds,
  mode,
  busy = false,
  onChange,
}: Props) {
  const [search, setSearch] = useState("");
  const [rarity, setRarity] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const wantedIds = useMemo(
    () => new Set(cardIds),
    [cardIds]
  );

  const series = useMemo(
    () => catalog.filter(card => card.rarity !== "secrete").map(card => card.series ?? ""),
    [catalog]
  );

  const sortedCards = useMemo(() => {
    const unique = new Map<string, Card>();

    for (const card of catalog) {
      if (card.rarity === "secrete") continue;
      if (!unique.has(card.id)) {
        unique.set(card.id, card);
      }
    }

    return Array.from(unique.values())
      .map(card => ({
        card,
        rarity: displayRarity(card),
      }))
      .sort((a, b) =>
        rarityRank(a.rarity) - rarityRank(b.rarity)
        || a.card.name.localeCompare(b.card.name, "fr")
        || a.card.id.localeCompare(b.card.id)
      );
  }, [catalog]);

  const rows = useMemo(() => {
    const matches = createCatalogueSearch(search, series);

    return sortedCards.filter(row => {
      const wanted = wantedIds.has(row.card.id);

      if (mode === "add" && wanted) return false;
      if (mode !== "add" && !wanted) return false;

      if (rarity !== "all" && row.rarity !== rarity) {
        return false;
      }

      return matches(
        row.card.series ?? "",
        row.card.name,
        row.card.title
      );
    });
  }, [sortedCards, wantedIds, mode, rarity, search, series]);

  const missingCount = useMemo(() => {
    if (mode === "add") return 0;

    const availableIds = new Set(
      sortedCards.map(row => row.card.id)
    );

    return Array.from(wantedIds).filter(
      id => !availableIds.has(id)
    ).length;
  }, [sortedCards, wantedIds, mode]);

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label="Rechercher une carte"
          placeholder="Personnage ou animé..."
          value={search}
          onChange={event => {
            setSearch(event.target.value);
            setLimit(PAGE_SIZE);
          }}
        />

        <select
          aria-label="Filtrer par rareté"
          value={rarity}
          onChange={event => {
            setRarity(event.target.value);
            setLimit(PAGE_SIZE);
          }}
          className="w-full min-w-0 rounded-lg border bg-background p-2 text-sm"
        >
          <option value="all">
            Toutes les raretés
          </option>

          {RARITY_ORDER.filter(value => value !== "secrete").map(value => (
            <option key={value} value={value}>
              {RARITY[value].label}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs text-muted-foreground">
        {rows.length} carte(s) correspondant aux filtres.
      </p>

      {missingCount > 0 && (
        <p role="status" className="text-xs text-muted-foreground">
          {missingCount} carte(s) recherchée(s) actuellement
          indisponible(s) dans le catalogue chargé.
        </p>
      )}

      <div className="max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain">
        {rows.slice(0, limit).map(({ card, rarity }) => {
          const art = resolveCardIllustration(card);
          const style = RARITY[rarity];

          return (
            <div
              key={card.id}
              className={`flex items-center gap-3 rounded-lg border p-2 ${style.border}`}
            >
              {art ? (
                <img
                  src={art}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-20 w-14 shrink-0 rounded object-cover"
                />
              ) : (
                <span className="flex h-20 w-14 shrink-0 items-center justify-center rounded bg-muted text-xs">
                  Carte
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-bold">
                  {card.name}
                </p>

                <p className="break-words text-xs text-muted-foreground">
                  {card.series}
                </p>

                <p className={`text-xs font-semibold ${style.text}`}>
                  {style.label}
                </p>
              </div>

              {mode !== "view" && onChange && (
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "add" ? "default" : "outline"}
                  disabled={busy}
                  aria-label={
                    mode === "add"
                      ? `Ajouter ${card.name}`
                      : `Retirer ${card.name}`
                  }
                  onClick={() =>
                    onChange(card.id, mode === "add")
                  }
                >
                  {mode === "add" ? "Ajouter" : "Retirer"}
                </Button>
              )}
            </div>
          );
        })}

        {rows.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {mode !== "add" && wantedIds.size === 0
              ? "Aucune carte recherchée pour le moment."
              : "Aucune carte ne correspond aux filtres."}
          </p>
        )}

        {rows.length > limit && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setLimit(value => value + PAGE_SIZE)}
          >
            Afficher plus de cartes
          </Button>
        )}
      </div>
    </div>
  );
}