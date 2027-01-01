import { searchKey, createCatalogueSearch } from "@/lib/catalogue-search";
import { MangaPackPreview } from "@/components/MangaPackPreview";
import type { MangaCatalogue } from "@/lib/manga.beta2";

import { mangaPreviewEnabled } from "@/lib/manga-preview";
import { isDrawableCard } from "@/lib/drawable-cards";
import { getDrawableTranscendances, getPackDropRate } from "@/lib/pack-drop-rates";
import { previewPopularity } from "@/lib/featured-popularity";
import { Card, PackId, Rarity, inPack, normalizeCatalogCard } from "@/lib/cards";
import { RARITY, effectiveDropRate } from "@/lib/cards";
import { RARITY_ORDER } from "@/lib/cards";

import { isTranscendenceCatalogCard } from "@/lib/cards";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Eye, Heart, Lock, X } from "lucide-react";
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
  officialCatalogue?: boolean;
  catalogueUnavailable?: boolean;
  onRetryCatalogue?: () => void;
  onRetryOwnership?: () => void;
  customCards?: readonly CustomTranscendanceCard[];
  mangaData?: MangaCatalogue | undefined;
};

type RarityFilter = Rarity | "all" | "manga";
type OwnershipFilter = "all" | "owned" | "missing";

const PREVIEW_PAGE_SIZE = 24;
const PreviewAnimeCard = memo(ZoomableCard);

function rateLabel(
  rarity: Rarity,
  pack: PackId,
  customCards: readonly CustomTranscendanceCard[],
) {
  return `${String(getPackDropRate(rarity, pack, customCards)).replace(".", ",")} %`;
}


export function BoosterPreviewDialog({
  cards,
  pack,
  packLabel,
  open,
  onOpenChange,
  ownedCardIds,
  ownershipError = false,
  officialCatalogue = false,
  catalogueUnavailable = false,
  onRetryCatalogue,
  onRetryOwnership,
  customCards = CUSTOM_TRANSCENDANCE_CARDS,
  mangaData,
}: Props) {
  const { session, guest } = useAuth();
  const mangaUserId = session?.user.id ?? "";
  const hasManga = mangaPreviewEnabled && officialCatalogue && !!mangaUserId && !!mangaData && ((!!mangaData.eternite?.enabled && mangaData.eternite.rank >= 4 && mangaData.eternite.cards.some(c => pack === "zenkai" || c.packs.includes(pack))) || (!!mangaData.apotheose?.enabled && mangaData.apotheose.rank >= 3 && mangaData.apotheose.cards.some(c => pack === "zenkai" || c.packs.includes(pack))) || (mangaData.enabled && mangaData.rank > 0 && mangaData.cards.some(c => pack === "zenkai" || c.packs.includes(pack))) || (!!mangaData.eveil?.enabled && mangaData.eveil.rank >= 2 && mangaData.eveil.cards.some(c => pack === "zenkai" || c.packs.includes(pack))));
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const [filter, setFilter] = useState<RarityFilter>("all");
  useEffect(() => { if (!hasManga && filter === "manga") setFilter("all"); }, [hasManga, filter]);
  useEffect(() => {
    if (
      (filter === "secrete" && !["shonen", "protagoniste", "antagoniste", "zenkai", "duo"].includes(pack)) ||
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
  const [ownershipFilter, setOwnershipFilter] =
    useState<OwnershipFilter>("all");

  const catalogueKnown = !officialCatalogue || (
    !catalogueUnavailable &&
    cards.length > 0 &&
    cards.every(card => card.beta2Draw !== undefined)
  );

  const ownershipKnown =
    catalogueKnown && ownedCardIds !== null && !ownershipError;
  const activeOwnershipFilter = ownershipKnown
    ? ownershipFilter
    : "all";
  const [search, setSearch] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const deferredSearch = useDeferredValue(search);
  const [pagination, setPagination] = useState({ pack, filter, favoritesOnly, ownership: activeOwnershipFilter, open, search: deferredSearch, count: PREVIEW_PAGE_SIZE });
  const visibleCount =
    pagination.pack === pack && pagination.filter === filter &&
    pagination.favoritesOnly === favoritesOnly && pagination.ownership === activeOwnershipFilter && pagination.open === open && pagination.search === deferredSearch
      ? pagination.count
      : PREVIEW_PAGE_SIZE;
  useEffect(() => {
    setPagination({ pack, filter, favoritesOnly, ownership: activeOwnershipFilter, open, search: deferredSearch, count: PREVIEW_PAGE_SIZE });
  }, [pack, filter, favoritesOnly, activeOwnershipFilter, open, deferredSearch]);
  const overrides = useRarityOverrides();
  const { favoriteCardIds, toggleFavorite, error: favoritesError } = useFavoriteCards();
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
    if (!catalogueKnown) return [];

    const rawEntries: PreviewEntry[] = officialCatalogue
      ? cards
          .filter(card => card.beta2Draw?.packs.includes(pack))
          .map(card => {
            const customTranscendance =
              card.beta2Draw?.customTranscendance === true;

            const configured = customTranscendance
              ? CUSTOM_TRANSCENDANCE_CARDS.find(
                  item => item.id === card.id
                )
              : undefined;

            return {
              id: card.id,
              card: configured
                ? customTranscendanceAsCard(configured)
                : card,
              customTranscendance,
            };
          })
      : [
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
    if (entry.card.rarity === "secrete") return false;
    if (officialCatalogue) {
      if (seenCharacterKeys.has(entry.card.id)) return false;
      seenCharacterKeys.add(entry.card.id);
      return true;
    }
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
  }, [cards, pack, overrides, customForPack, officialCatalogue, catalogueKnown]);

  const ownedCount = useMemo(
    () => ownershipKnown
      ? entries.filter(entry => ownedCardIds?.has(entry.card.id)).length
      : null,
    [entries, ownedCardIds, ownershipKnown]
  );

  const missingCount = ownedCount === null
    ? null
    : entries.length - ownedCount;

  const completion = ownedCount === null
    ? null
    : entries.length > 0
      ? ownedCount === entries.length
        ? 100
        : Math.min(
            99.9,
            Math.round((ownedCount / entries.length) * 1000) / 10
          )
      : 0;

  const searchTerm = searchKey(deferredSearch);
  const matchesSearch = useMemo(() => createCatalogueSearch(
    searchTerm, [
      ...cards.map(card => card.series ?? ""),
      ...entries.map(entry => entry.card.series ?? ""),
    ]
  ), [searchTerm, cards, entries]);

  const visibleEntries = useMemo(() =>
    entries.filter(entry => (
      (
        activeOwnershipFilter === "all" ||
        (activeOwnershipFilter === "owned"
          ? ownedCardIds?.has(entry.card.id) === true
          : ownedCardIds?.has(entry.card.id) === false)
      ) &&
      (!favoritesOnly || favoriteIds.has(entry.card.id)) &&
      (filter === "all" || (
        entry.customTranscendance
          ? filter === "transcendance"
          : entry.card.rarity === filter
      )) &&
      matchesSearch(entry.card.series ?? "", entry.card.name, entry.card.title)
    )),
    [entries, favoritesOnly, favoriteIds, filter, matchesSearch, activeOwnershipFilter, ownedCardIds]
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
  const rateLabels = useMemo(() => {
    const rarities = new Set<Rarity>(RARITY_ORDER.filter(r => r !== "secrete").filter(r =>
      pack === "duo" ? r !== "transcendance" : r !== "duo" && (r !== "transcendance" || hasTranscendance)
    ));
    for (const entry of entries) rarities.add(entry.customTranscendance ? "transcendance" : entry.card.rarity);
    return new Map([...rarities].map(rarity => {
      if (!officialCatalogue) {
        return [rarity, rateLabel(rarity, pack, customForPack)];
      }

      let rate = effectiveDropRate(rarity, pack);

      if (!hasTranscendance && rarity === "transcendance") {
        rate = 0;
      }

      if (!hasTranscendance && rarity === "mythique") {
        rate = Math.round(
          (rate + effectiveDropRate("transcendance", pack)) * 100
        ) / 100;
      }

      return [
        rarity,
        `${String(rate).replace(".", ",")} %`,
      ];
    }));
  }, [pack, customForPack, entries, hasTranscendance, officialCatalogue]);
  const duoSecretCard = officialCatalogue && catalogueKnown && pack === "duo"
    ? cards.find(card => card.id === "izuku-katsuki-duo-secret" && card.rarity === "secrete")
    : undefined;
  const duoSecretOwned = !!duoSecretCard && ownershipKnown && ownedCardIds?.has(duoSecretCard.id) === true;
  const showDuoSecretPreview = !!duoSecretCard &&
    (filter === "all" || filter === "secrete") &&
    (activeOwnershipFilter === "all" || (activeOwnershipFilter === "owned" ? duoSecretOwned : !duoSecretOwned)) &&
    (!favoritesOnly || (duoSecretOwned && favoriteIds.has(duoSecretCard.id))) &&
    (!searchTerm || (duoSecretOwned && matchesSearch(duoSecretCard.series ?? "", duoSecretCard.name, duoSecretCard.title)));
  const secretCount = officialCatalogue && catalogueKnown ? (pack === "shonen" || pack === "zenkai" ? 8 : pack === "protagoniste" ? 6 : pack === "antagoniste" ? 2 : duoSecretCard ? 1 : 0) : 0;
  const showSecret = secretCount > 0;
  useEffect(() => { if (!showSecret && filter === "secrete") setFilter("all"); }, [showSecret, filter]);
  const filters: RarityFilter[] = ["all", ...RARITY_ORDER.filter(r => r !== "secrete" || showSecret).filter((r) =>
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
            Aucune Transcendance dans ce pack. Rareté Duo : 0,1 %
            {!officialCatalogue && " — prochainement"}.
          </p>
        )}
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Input className="text-base sm:text-sm" aria-label="Rechercher un personnage ou un anime" placeholder="Personnage ou anime…" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Button type="button" variant="glass" size="icon" aria-label="Effacer la recherche" disabled={!search} onClick={() => setSearch("")}>
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        {!officialCatalogue && pack === "shonen" && <p className="text-xs text-muted-foreground">En ligne, la règle universelle doit encore être activée côté serveur : certaines cartes de cet aperçu peuvent être indisponibles au tirage.</p>}
        {!officialCatalogue && customForPack.length > 0 && <p className="text-xs text-muted-foreground">Les Transcendances exclusives sont disponibles dans la simulation invitée ; leur obtention en ligne dépend du serveur.</p>}
        {!catalogueKnown && (
          <p role="status" className="text-xs text-muted-foreground">
            Catalogue officiel indisponible ou en cours de chargement.
            {" "}
            {onRetryCatalogue && (
              <button
                type="button"
                className="underline"
                onClick={onRetryCatalogue}
              >
                Actualiser le catalogue
              </button>
            )}
          </p>
        )}

        {catalogueKnown && !ownershipKnown && (
          ownershipError ? (
            <p role="alert" className="text-xs text-destructive">
              Impossible de vérifier ta collection.{" "}
              {onRetryOwnership && <button type="button" className="underline" onClick={onRetryOwnership}>Réessayer</button>}
            </p>
          ) : <p role="status" className="text-xs text-muted-foreground">Vérification de ta collection…</p>
        )}
        <section
          aria-label="Progression du pack"
          className="rounded-xl border border-primary/20 bg-surface/70 p-3 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">
              Ma progression
            </h3>
            {completion !== null && (
              <span className="text-sm font-bold text-amber-300">
                {completion.toLocaleString("fr-FR")} %
              </span>
            )}
          </div>

          {ownedCount !== null && completion !== null ? (
            <>
              <p className="mt-1 text-xs text-muted-foreground">
                {ownedCount.toLocaleString("fr-FR")} / {entries.length.toLocaleString("fr-FR")} cartes possédées
                {" · "}
                {missingCount?.toLocaleString("fr-FR")} manquantes
              </p>

              <div
                role="progressbar"
                aria-label="Progression de collection du pack"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completion}
                className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-300 transition-[width]"
                  style={{ width: `${completion}%` }}
                />
              </div>
            </>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Progression momentanément indisponible.
            </p>
          )}

          <div
            role="group"
            aria-label="Filtrer par possession"
            className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2"
          >
            {([
              ["all", "Toutes les cartes"],
              ["owned", "Possédées"],
              ["missing", "Manquantes"],
            ] as const).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={activeOwnershipFilter === value ? "hero" : "glass"}
                aria-pressed={activeOwnershipFilter === value}
                disabled={!ownershipKnown && value !== "all"}
                className="h-auto min-h-10 min-w-0 whitespace-normal px-1 text-xs sm:text-sm"
                onClick={() => setOwnershipFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={favoritesOnly ? "hero" : "glass"} aria-pressed={favoritesOnly} onClick={() => { if (filter === "manga") setFilter("all"); setFavoritesOnly(!favoritesOnly); }}>
            ★ Mes favoris ({favoritesError ? "…" : favoriteCount})
          </Button>

        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par rareté">
          {hasManga && <Button type="button" size="sm" variant={filter === "manga" ? "hero" : "glass"} aria-pressed={filter === "manga"} onClick={() => { setFavoritesOnly(false); setFilter("manga"); }} className="gap-1.5 border-violet-400/60 text-violet-300">Manga</Button>}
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
              {rarity === "all" ? "Toutes" : rarity === "manga" ? "Manga" : (
                <>
                  {pack === "duo" && rarity === "secrete" ? "Duo Secrète" : RARITY[rarity].label}
                  <span className="text-[10px] opacity-75">{rarity === "secrete" ? "???" : rateLabels.get(rarity)}</span>
                </>
              )}
            </Button>
          ))}
        </div>

        {hasManga && mangaData && open && session?.user.id && (filter === "all" || filter === "manga") && !favoritesOnly && ["shonen","seinen","shojo","sport","protagoniste","antagoniste","zenkai"].includes(pack) && <MangaPackPreview key={session.user.id} data={mangaData} pack={pack} search={deferredSearch} ownership={activeOwnershipFilter} />}
        {showDuoSecretPreview && duoSecretCard && (
          <div className="booster-preview-cards grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            <div className="mx-auto w-full max-w-44" data-duo-secret-preview={duoSecretOwned ? "owned" : "hidden"}>
              {duoSecretOwned ? (
                <PreviewAnimeCard card={duoSecretCard} compact preloadImages staticEffects={false} />
              ) : (
                <div className="relative w-full overflow-hidden rounded-xl" style={{ containerType: "inline-size" }}>
                  <img src="/secrets/izuku-katsuki-duo/frame-preview.png" alt="Carte Duo Secrète" className="block w-full rounded-xl" draggable={false} />
                  <div className="pointer-events-none absolute inset-x-[18%] top-[15%] flex items-center justify-center">
                    <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md border border-amber-200/60 bg-black/90 px-1.5 py-0.5 font-serif font-semibold italic leading-tight text-amber-50 shadow-sm" style={{ fontSize: "clamp(7px, 5.8cqw, 12px)" }}>
                      <Lock aria-hidden className="shrink-0" style={{ width: "0.85em", height: "0.85em" }} />
                      Duo Secrète
                    </span>
                  </div>
                  <div className="pointer-events-none absolute inset-x-[18%] bottom-[17%] flex justify-center">
                    <span className="w-full rounded-md border border-amber-200/60 bg-black/90 py-0.5 text-center font-serif font-bold italic leading-tight text-amber-50" style={{ fontSize: "clamp(10px, 8cqw, 16px)" }}>???</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {pack !== "duo" && showSecret && (filter === "all" || filter === "secrete") && !searchTerm && !favoritesOnly && activeOwnershipFilter !== "owned" && (
          <div className="booster-preview-cards grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: secretCount }, (_, index) => (
              <div key={index} className="mx-auto w-full max-w-44">
                <div aria-label="Carte secrète" className="w-full max-w-44 space-y-2">
                  <img src="/secrets/sukuna/frame-preview.png" alt="Carte secrète" className="w-full rounded-xl" draggable={false} />
                </div>
              </div>
            ))}
          </div>
        )}
        {filter === "manga" ? null : !catalogueKnown ? null : filter === "secrete" && showSecret && (pack !== "duo" || showDuoSecretPreview) ? null : visibleEntries.length === 0 && showDuoSecretPreview ? null : visibleEntries.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{searchTerm ? "Aucune carte ne correspond à cette recherche et à ces filtres." : favoritesOnly ? "Aucune carte favorite ne correspond à ces filtres dans ce pack." : activeOwnershipFilter === "owned"
              ? "Aucune carte possédée ne correspond à ces filtres."
              : activeOwnershipFilter === "missing"
                ? "Aucune carte manquante ne correspond à ces filtres."
                : "Aucune carte de cette rareté dans ce pack."}</p>
        ) : (
          <div className="booster-preview-cards grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {visibleEntries.slice(0, filter === "transcendance" ? visibleEntries.length : visibleCount).map((entry) => {
              const rarity = entry.customTranscendance ? "transcendance" : entry.card.rarity;
              const favoriteName = entry.card.name;
              const owned = ownershipKnown
                ? ownedCardIds?.has(entry.card.id) === true
                : null;
              return (
                <article
                  key={entry.id}
                  data-ownership={owned === null ? "unknown" : owned ? "owned" : "missing"}
                  className="mx-auto flex w-full max-w-44 flex-col items-center gap-2">
                  <div className="relative w-full">
                    <PreviewAnimeCard
                      card={entry.card}
                      customTranscendance={entry.customTranscendance}
                      previewGrayscale={owned === false}
                      compact
                      preloadImages
                    />
                    <button
                      type="button"
                      aria-label={`${favoriteIds.has(entry.card.id) ? "Retirer" : "Ajouter"} ${favoriteName} ${favoriteIds.has(entry.card.id) ? "des" : "aux"} favoris`}
                      aria-pressed={favoriteIds.has(entry.card.id)}
                      onClick={async () => {
                        try {
                          const result = toggleFavorite(entry.card.id);
                          const added = typeof result === "boolean" ? result : await result;
                          if (import.meta.env.MODE === "beta2") {
                            toast.success(added ? "Ajouté à tes cartes favorites ★" : "Retiré de tes cartes favorites");
                            return;
                          }
                          notifyGameSuccess(notificationsScope, "collection", added ? "Ajouté à tes cartes favorites ★" : "Retiré de tes cartes favorites");
                        } catch {
                          toast.error("Impossible d'enregistrer tes cartes favorites. Vérifie ta connexion ou ton stockage.");
                        }
                      }}
                      className="absolute right-2 top-2 z-40 rounded-full bg-background/80 p-2 text-foreground/70 transition-colors hover:text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <Heart aria-hidden className={cn("size-4", favoriteIds.has(entry.card.id) && "fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]")} />
                    </button>
                  </div>
                  <p className="w-full text-center text-[10px] font-semibold text-muted-foreground">
                    {pack === "duo" && rarity === "secrete" ? "Duo Secrète" : RARITY[rarity].label} · {rateLabels.get(rarity)}
                  </p>

                  {owned !== null && (
                    <span className={cn(
                      "text-center text-[10px] font-semibold",
                      owned ? "text-emerald-400" : "text-muted-foreground"
                    )}>
                      {owned ? "✓ Possédée" : "Non obtenue"}
                    </span>
                  )}

                </article>
              );
            })}
          </div>
        )}
        {filter !== "transcendance" && visibleEntries.length > visibleCount && (
          <Button type="button" variant="glass" className="w-full" onClick={() => setPagination({
            pack, filter, favoritesOnly, ownership: activeOwnershipFilter, open, search: deferredSearch, count: visibleCount + PREVIEW_PAGE_SIZE,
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
