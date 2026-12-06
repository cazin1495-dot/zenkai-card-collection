import { isDrawableCard } from "@/lib/drawable-cards";
import { getDrawableTranscendances, getPackDropRate } from "@/lib/pack-drop-rates";
import { previewPopularity } from "@/lib/featured-popularity";
import { CATALOG_RARITIES, Card, PackId, Rarity, applyRemoteRarityOverrides, getUserRarityOverrides, inPack, isCatalogRarity, isCatalogRarityLocked, normalizeCatalogCard } from "@/lib/cards";
import { RARITY } from "@/lib/cards";
import { RARITY_ORDER } from "@/lib/cards";

import { isTranscendenceCatalogCard } from "@/lib/cards";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Eye, Heart, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { notificationScope } from "@/lib/notifications";
import { notifyGameSuccess } from "@/lib/game-notify";
import { TranscendFrame } from "@/components/AnimeCard";
import { ZoomableCard } from "@/components/CardZoom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { saveRarityOverride } from "@/lib/rarity-overrides";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard, type CustomTranscendanceCard } from "@/lib/transcendance-cards";
import { useFavoriteCards } from "@/lib/favorites";
import { cn } from "@/lib/utils";
import { useRarityOverrides } from "@/hooks/use-rarity-overrides";

type PreviewEntry = {
  id: string;
  card: Card;
  customTranscendance: boolean;
};

type Props = {
  cards: Card[];
  pack: PackId;
  packLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ownedCardIds: ReadonlySet<string> | null;
  ownershipError?: boolean;
  onRetryOwnership?: () => void;
  customCards?: readonly CustomTranscendanceCard[];
};

type RarityFilter = Rarity | "all";

const PREVIEW_PAGE_SIZE = 24;
const PreviewAnimeCard = memo(ZoomableCard);

function rateLabel(
  rarity: Rarity,
  pack: PackId,
  customCards: readonly CustomTranscendanceCard[],
) {
  return `${String(getPackDropRate(rarity, pack, customCards)).replace(".", ",")} %`;
}

function searchKey(value: string) {
  return value.trim().toLocaleLowerCase("fr").normalize("NFD").replace(/\p{M}/gu, "");
}

export function BoosterPreviewDialog({
  cards,
  pack,
  packLabel,
  open,
  onOpenChange,
  ownedCardIds,
  ownershipError = false,
  onRetryOwnership,
  customCards = CUSTOM_TRANSCENDANCE_CARDS,
}: Props) {
  const { session, guest } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const [filter, setFilter] = useState<RarityFilter>("all");
  useEffect(() => {
    if (
      (pack === "duo" && filter === "transcendance") ||
      (pack !== "duo" && filter === "duo")
    ) {
      setFilter("all");
    }
  }, [pack, filter]);

  useEffect(() => {
    if (pack === "duo") {
      setFilter((current) => current === "transcendance" ? "all" : current);
    }
  }, [pack]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingRarity, setSavingRarity] = useState(false);
  const [search, setSearch] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const deferredSearch = useDeferredValue(search);
  const [pagination, setPagination] = useState({ pack, filter, favoritesOnly, open, search: deferredSearch, count: PREVIEW_PAGE_SIZE });
  const visibleCount =
    pagination.pack === pack && pagination.filter === filter &&
    pagination.favoritesOnly === favoritesOnly && pagination.open === open && pagination.search === deferredSearch
      ? pagination.count
      : PREVIEW_PAGE_SIZE;
  useEffect(() => {
    setPagination({ pack, filter, favoritesOnly, open, search: deferredSearch, count: PREVIEW_PAGE_SIZE });
  }, [pack, filter, favoritesOnly, open, deferredSearch]);
  const overrides = useRarityOverrides();
  const { favoriteCardIds, toggleFavorite } = useFavoriteCards();
  const favoriteIds = useMemo(() => new Set(favoriteCardIds), [favoriteCardIds]);
  const customForPack = useMemo(() => {
    const mergedCustomCards = [
    ...CUSTOM_TRANSCENDANCE_CARDS,
    ...customCards.filter(
      (c) => !CUSTOM_TRANSCENDANCE_CARDS.some((d) => d.id === c.id || d.name.trim().toLowerCase() === c.name.trim().toLowerCase())
    ),
  ];
  return getDrawableTranscendances(pack, mergedCustomCards);
  }, [customCards, pack]);

  const entries = useMemo<PreviewEntry[]>(() => {
    const rawEntries: PreviewEntry[] = [
    ...customForPack.map((card) => ({
      id: `custom-${card.id}`,
      card: customTranscendanceAsCard(card),
      customTranscendance: true,
    })),
    ...cards.filter((card) => isDrawableCard(card) && inPack(card, pack)).map((card) => ({
      id: card.id,
      card: normalizeCatalogCard(card, overrides),
      customTranscendance: false,
    })),
  ];

    const seenCharacterKeys = new Set<string>();
  const dedupedRawEntries = rawEntries.filter((entry) => {
    if (pack === "duo" && (entry.customTranscendance || !inPack(entry.card, pack))) return false;
    const seriesNorm = (entry.card.series || "").trim().toLocaleLowerCase("fr");
    const nameNorm = entry.card.name
      .trim()
      .toLocaleLowerCase("fr")
      .replace(/ky[uû]bi\s*\(kurama\)/g, "kurama");
    const rarityNorm = entry.customTranscendance ? "transcendance" : entry.card.rarity; const baseSeries = seriesNorm.startsWith("dragon ball") ? "dragon ball" : seriesNorm; const baseName = nameNorm.replace(/^son\s+/, "").trim(); const key = rarityNorm === "transcendance" ? `tr::${baseSeries}::${baseName}` : `${seriesNorm}::${nameNorm}`;
    if (seenCharacterKeys.has(key)) return false;
    seenCharacterKeys.add(key);
    return true;
  });

  const animePopularity = new Map<string, { maxPop: number; totalPop: number }>();
    for (const entry of dedupedRawEntries) {
      const seriesKey = (entry.card.series || "Autre").trim().toLocaleLowerCase("fr");
      const pop = previewPopularity(entry.card);
      const current = animePopularity.get(seriesKey) ?? { maxPop: 0, totalPop: 0 };
      animePopularity.set(seriesKey, {
        maxPop: Math.max(current.maxPop, pop),
        totalPop: current.totalPop + pop,
      });
    }

    return dedupedRawEntries.sort((left, right) => {
           const leftRarity = left.customTranscendance ? "transcendance" : left.card.rarity;
      const rightRarity = right.customTranscendance ? "transcendance" : right.card.rarity;
      const rarityDiff = RARITY_ORDER.indexOf(leftRarity) - RARITY_ORDER.indexOf(rightRarity);
      if (rarityDiff !== 0) return rarityDiff;

      const leftSeries = (left.card.series || "Autre").trim();
      const rightSeries = (right.card.series || "Autre").trim();
      const leftAnime = animePopularity.get(leftSeries.toLocaleLowerCase("fr")) ?? { maxPop: 0, totalPop: 0 };
      const rightAnime = animePopularity.get(rightSeries.toLocaleLowerCase("fr")) ?? { maxPop: 0, totalPop: 0 };

      if (rightAnime.maxPop !== leftAnime.maxPop) return rightAnime.maxPop - leftAnime.maxPop;
      if (rightAnime.totalPop !== leftAnime.totalPop) return rightAnime.totalPop - leftAnime.totalPop;

      const seriesDiff = leftSeries.localeCompare(rightSeries, "fr");
      if (seriesDiff !== 0) return seriesDiff;

      return previewPopularity(right.card) - previewPopularity(left.card) || left.id.localeCompare(right.id);
    });
  }, [cards, pack, overrides, customForPack]);

  const searchIndex = useMemo(() =>
    entries.map((entry) => ({
      entry,
      keys: [
        entry.card.name,
        entry.card.series ?? "",
        entry.card.title,
      ].map(searchKey),
    })),
    [entries]
  );

  const searchTerm = searchKey(deferredSearch);

  const visibleEntries = useMemo(() =>
    searchIndex.filter(({ entry, keys }) => (
      (!favoritesOnly || favoriteIds.has(entry.card.id)) &&
      (filter === "all" || (
        entry.customTranscendance
          ? filter === "transcendance"
          : entry.card.rarity === filter
      )) &&
      (!searchTerm || keys.some(key => key.includes(searchTerm)))
    )).map(({ entry }) => entry),
    [searchIndex, favoritesOnly, favoriteIds, filter, searchTerm]
  );

  const hasTranscendance = pack !== "duo" &&
    entries.some(entry =>
      entry.customTranscendance ||
      String(entry.card.rarity) === "transcendance"
    );

  useEffect(() => {
    if (!hasTranscendance && filter === "transcendance") {
      setFilter("all");
    }
  }, [hasTranscendance, filter]);
  const favoriteCount = useMemo(() => entries.filter((entry) => favoriteIds.has(entry.card.id)).length, [entries, favoriteIds]);
  const filters: RarityFilter[] = ["all", ...RARITY_ORDER.filter((r) =>
    pack === "duo"
      ? r !== "transcendance"
      : r !== "duo" &&
        (r !== "transcendance" || hasTranscendance)
  )];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="glass" size="sm" className="w-52 border-primary/40 bg-surface/90 font-semibold text-foreground shadow-sm">
          <Eye aria-hidden /> Voir les cartes du pack
        </Button>
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:p-0"
        onOpenAutoFocus={event => {
          event.preventDefault();
          titleRef.current?.focus({ preventScroll: true });
        }}
      >
        <div className="booster-preview-scroll relative isolate min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle ref={titleRef} tabIndex={-1}>
            Contenu du pack {packLabel}
          </DialogTitle>
          <DialogDescription>Cartes disponibles et taux de drop par carte.</DialogDescription>
        {pack === "duo" && (
          <p className="text-xs font-semibold text-emerald-400">
            Aucune Transcendance dans ce pack. Rareté Duo : 0,1 % — prochainement.
          </p>
        )}
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Input className="text-base sm:text-sm" aria-label="Rechercher un personnage ou un anime" placeholder="Personnage ou anime…" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Button type="button" variant="glass" size="icon" aria-label="Effacer la recherche" disabled={!search} onClick={() => setSearch("")}>
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        {pack === "shonen" && <p className="text-xs text-muted-foreground">En ligne, la règle universelle doit encore être activée côté serveur : certaines cartes de cet aperçu peuvent être indisponibles au tirage.</p>}
        {customForPack.length > 0 && <p className="text-xs text-muted-foreground">Les Transcendances exclusives sont disponibles dans la simulation invitée ; leur obtention en ligne dépend du serveur.</p>}
        {customForPack.length > 0 && ownedCardIds === null && (
          ownershipError ? (
            <p role="alert" className="text-xs text-destructive">
              Impossible de vérifier ta collection.{" "}
              {onRetryOwnership && <button type="button" className="underline" onClick={onRetryOwnership}>Réessayer</button>}
            </p>
          ) : <p role="status" className="text-xs text-muted-foreground">Vérification de ta collection…</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={favoritesOnly ? "hero" : "glass"} aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}>
            ★ Mes favoris ({favoriteCount})
          </Button>
          <Button type="button" size="sm" variant={editing ? "hero" : "glass"} aria-pressed={editing} onClick={() => setEditing(!editing)}>
            <Pencil aria-hidden /> Éditer les raretés
          </Button>
          {editing && <Button type="button" size="sm" variant="glass" onClick={async () => {
            try {
              await navigator.clipboard.writeText(`export const USER_RARITY_OVERRIDES = ${JSON.stringify(overrides, null, 2)} as const;`);
              notifyGameSuccess(notificationsScope, "systeme", "Configuration copiée !");
            } catch {
              toast.error("Impossible de copier la configuration dans le presse-papiers.");
            }
          }}>Exporter ma config</Button>}
        </div>
        {editing && <p className="text-xs text-muted-foreground">Seul le propriétaire peut enregistrer les raretés globales. Les tirages et gains des comptes connectés restent régis par le serveur. Les Transcendances restent liées aux copies.</p>}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par rareté">
          {filters.map((rarity) => (
            <Button
              key={rarity}
              type="button"
              size="sm"
              variant={filter === rarity ? "hero" : "glass"}
              aria-pressed={filter === rarity}
              onClick={() => setFilter(rarity)}
              className="gap-1.5"
            >
              {rarity === "all" ? "Toutes" : (
                <>
                  {RARITY[rarity].label}
                  <span className="text-[10px] opacity-75">{rateLabel(rarity, pack, customForPack)}</span>
                </>
              )}
            </Button>
          ))}
        </div>

        {visibleEntries.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{searchTerm ? "Aucune carte ne correspond à cette recherche et à ces filtres." : favoritesOnly ? "Aucune carte favorite ne correspond à ces filtres dans ce pack." : "Aucune carte de cette rareté dans ce pack."}</p>
        ) : (
          <div className="booster-preview-cards grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {visibleEntries.slice(0, filter === "transcendance" ? visibleEntries.length : visibleCount).map((entry) => {
              const rarity = entry.customTranscendance ? "transcendance" : entry.card.rarity;
              const favoriteName = entry.card.name;
              return (
                <article key={entry.id} className="mx-auto flex w-full max-w-44 flex-col items-center gap-2">
                  <div className="relative w-full">
                    <PreviewAnimeCard card={entry.card} customTranscendance={entry.customTranscendance} compact preloadImages />
                    <button
                      type="button"
                      aria-label={`${favoriteIds.has(entry.card.id) ? "Retirer" : "Ajouter"} ${favoriteName} ${favoriteIds.has(entry.card.id) ? "des" : "aux"} favoris`}
                      aria-pressed={favoriteIds.has(entry.card.id)}
                      onClick={() => {
                        try {
                          const added = toggleFavorite(entry.card.id);
                          notifyGameSuccess(notificationsScope, "collection", added ? "Ajouté à tes cartes favorites ★" : "Retiré de tes cartes favorites");
                        } catch {
                          toast.error("Impossible d'enregistrer tes cartes favorites. Vérifie le stockage du navigateur.");
                        }
                      }}
                      className="absolute right-2 top-2 z-40 rounded-full bg-background/80 p-2 text-foreground/70 transition-colors hover:text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <Heart aria-hidden className={cn("size-4", favoriteIds.has(entry.card.id) && "fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]")} />
                    </button>
                  </div>
                  <p className="w-full text-center text-[10px] font-semibold text-muted-foreground">
                    {RARITY[rarity].label} · {rateLabel(rarity, pack, customForPack)}
                  </p>
                  {editing && (entry.customTranscendance ? (
                    <p className="text-center text-xs text-muted-foreground">Transcendance exclusive</p>
                  ) : isCatalogRarityLocked(entry.card.id) ? (
                    <p className="text-center text-xs text-amber-300">
                      Rareté historique protégée
                    </p>
                  ) : (
                    <select
                      aria-label={`Rareté de ${entry.card.name}`}
                      value={entry.card.rarity}
                      disabled={savingRarity}
                      onChange={async (event) => {
                        const value = event.target.value;
                        if (!isCatalogRarity(value)) {
                          toast.error("Rareté invalide.");
                          return;
                        }
                        try {
                          setSavingRarity(true);
                          await saveRarityOverride(entry.card.id, value, entry.card.name);
                          applyRemoteRarityOverrides({ ...getUserRarityOverrides(), [entry.card.id]: value });
                          notifyGameSuccess(notificationsScope, "systeme", "Rareté d'affichage enregistrée pour tous les joueurs.");
                        } catch (error) {
                          console.error(error);
                          toast.error("Impossible d'enregistrer la rareté globale.");
                        } finally {
                          setSavingRarity(false);
                        }
                      }}
                      className="w-full rounded-lg border border-amber-400/40 bg-violet-950 px-2 py-1 text-xs text-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      {CATALOG_RARITIES.map((option) => <option key={option} value={option}>{RARITY[option].label}</option>)}
                    </select>
                  ))}
                </article>
              );
            })}
          </div>
        )}
        {filter !== "transcendance" && visibleEntries.length > visibleCount && (
          <Button type="button" variant="glass" className="w-full" onClick={() => setPagination({
            pack, filter, favoritesOnly, open, search: deferredSearch, count: visibleCount + PREVIEW_PAGE_SIZE,
          })}>
            Afficher plus (+24)
          </Button>
        )}
        </div>

        <div className="shrink-0 border-t border-border bg-background p-3">
          <DialogClose asChild>
            <Button
              type="button"
              variant="hero"
              className="min-h-11 w-full"
            >
              <X aria-hidden className="size-4" />
              Fermer l'aperçu
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MysteryTranscendanceCard() {
  return (
    <div className="reverse-card zenkai-transcendance-card relative aspect-[2.5/3.5] w-full overflow-hidden rounded-2xl shadow-[0_0_20px_rgba(175,82,222,0.45),0_0_12px_rgba(0,199,190,0.35)]">
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#251339_0%,#080611_48%,#000_100%)]">
        <span aria-hidden className="font-display text-7xl font-black text-amber-300 drop-shadow-[0_0_18px_rgba(251,191,36,0.9)]">?</span>
      </div>
      <TranscendFrame />
      <div className="premium-glass-label absolute inset-x-0 bottom-0 z-30 p-1">
        <p className="tcg-nameplate text-center font-display text-[9px] font-bold leading-tight">??? · Carte Transcendance</p>
      </div>
    </div>
  );
}
