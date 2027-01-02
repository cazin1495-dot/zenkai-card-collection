import { availableCollectionCounts, collectionFormKey } from "@/lib/collection-view";
import { useMarketLockedCopies } from "@/lib/market-locked-copies";
import { playZenkaiSound } from "@/lib/sfx";
import { searchKey, createCatalogueSearch } from "@/lib/catalogue-search";
import { Beta2RecycleDialog } from "@/components/Beta2RecycleDialog";
import { readBeta2Collection } from "@/lib/player-data.beta2";
import { getBeta2RecycleQuote, recycleBeta2Selection } from "@/lib/recycling.beta2";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { isEventExclusiveCardId } from "@/lib/event-card-policy";
import { useMarketQuoteIndex, marketQuoteKey } from "@/lib/market-quotes";
import { getMarketReferencePrice } from "@/lib/market-reference";
import { SUBSCRIPTION_TIERS, type SubscriptionTier } from "@/lib/subscription-tiers";
import { getSubscriptionTier } from "@/lib/subscription";
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ZoomableCollectionCard } from "@/components/CardZoom";
import { toast } from "sonner";
import { notifyGameSuccess } from "@/lib/game-notify";
import { notificationScope } from "@/lib/notifications";
import { Gift, Heart, Recycle } from "lucide-react";
import { cardsQuery } from "@/lib/queries";
import { loadDisplayCatalogue } from "@/lib/catalogue-display-cache";
import { isBeachCardId } from "@/lib/beach-cards";
import { CHRISTMAS_OFFERS, isChristmasCardId } from "@/lib/christmas-cards";
import { cardIdentity, getCardMarketPrice, getCardPopularityFactor, getCardRecycleValue, inPack, RARITY, RARITY_ORDER, type Card, type CatalogRarity, type PackId, type Rarity } from "@/lib/cards";
import { collectionEntries, filterCollectionOwnership, sortCollectionEntries, type CollectionEntry, type CollectionSort } from "@/lib/collection-view";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { getPlus } from "@/lib/subscription";
import { getGuestCollection, getGuestPlus, guestDuplicates, guestRecycleGroups, plusRecycleBonus, recycleGuestCollection, type GuestOwnedRow } from "@/lib/guest-collection";
import { MarketSaleDialog } from "@/components/MarketSaleDialog";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";
import { useFavoriteCards } from "@/lib/favorites";
import { MangaCardView } from "@/components/MangaCards";
import { allMangaCards, mangaCatalogueKey, readMangaCatalogue } from "@/lib/manga.beta2";
import { mangaPreviewEnabled } from "@/lib/manga-preview";
import { AnimeAlbum } from "@/components/AnimeAlbum";
import { isTranscendanceCatalogCard } from "@/lib/cards";



type Filter = "all" | PackId | "christmas" | "plage";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Toutes" },
  { id: "shonen", label: "Shonen" },
  { id: "seinen", label: "Seinen" },
  { id: "shojo", label: "Shojo" },
  { id: "sport", label: "Sport" },
  { id: "protagoniste", label: "Protagonistes" },
  { id: "antagoniste", label: "Antagonistes" },
  { id: "christmas", label: "Noël 2026" },
  { id: "plage", label: "Plage 2027" },
];
const RECYCLABLE_RARITIES = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as const satisfies readonly CatalogRarity[];
const DEFAULT_RECYCLE_RARITIES: readonly CatalogRarity[] = ["commune", "non_commune", "rare", "epique"];

const MemoCollectionCard = memo(ZoomableCollectionCard);

export function CollectionPage() {
  const { session, guest } = useAuth();
  const [albumView, setAlbumView] = useState(false);
  const beta2 = import.meta.env.MODE === "beta2";
  const localCollection = !beta2;
  const userId = session?.user.id;
  const mangaAvailable = beta2 && mangaPreviewEnabled && !!userId;
  const mangaQuery = useQuery({ queryKey: mangaCatalogueKey(userId ?? ""), queryFn: () => readMangaCatalogue(userId ?? ""), enabled: mangaAvailable, staleTime: 0, retry: false });
  const cards = useQuery(cardsQuery);
  const [displayCatalogue, setDisplayCatalogue] =
    useState<Card[] | undefined>(undefined);

  const catalogueReady = !!cards.data && !cards.isError;

  useEffect(() => {
    if (beta2 || cards.data) {
      setDisplayCatalogue(undefined);
      return;
    }

    let active = true;

    void loadDisplayCatalogue().then(cached => {
      if (active && cached) {
        setDisplayCatalogue(cached);
      }
    });

    return () => {
      active = false;
    };
  }, [cards.data]);
  const guestOwned = useQuery({ queryKey: ["guest-collection"], queryFn: getGuestCollection, enabled: localCollection });
  const plus = useQuery({ queryKey: ["guest-plus"], queryFn: getGuestPlus, enabled: localCollection });
  const accountPlus = useZenkaiPlus();
  const localBonus = getSubscriptionTier(session ? accountPlus.state : plus.data);
  const queryClient = useQueryClient();
  const onlineOwned = useQuery({
    queryKey: ["collection", userId ?? ""],
    queryFn: () => readBeta2Collection(userId ?? ""),
    enabled: beta2 && !!userId,
  });

  const onlineQuote = useQuery({
    queryKey: ["beta2-recycle-quote", userId ?? ""],
    queryFn: getBeta2RecycleQuote,
    enabled: beta2 && !!userId,
    staleTime: 0,
  });

  const recycleLock = useRef(false);
  const onlineRecycleByCard = useMemo(() => new Map((onlineQuote.data?.groups ?? []).flatMap(group => group.copies.map(copy => [copy.card_id, copy] as const))), [onlineQuote.data]);
  const ownedRows = beta2
    ? onlineOwned.data
    : guestOwned.data;
  const [recycling, setRecycling] = useState<string | null>(null);
  const [saleCopyId, setSaleCopyId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CollectionEntry | null>(null);
  const [recycleOpen, setRecycleOpen] = useState(false);
  useEffect(() => {
    if (!localCollection) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
      void queryClient.invalidateQueries({ queryKey: ["guest-plus"] });
    };
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [localCollection, queryClient]);

  async function recycle(card: Card) {
    if (beta2) {
      const quote = onlineQuote.data;
      const copy = onlineRecycleByCard.get(card.id);
      if (!userId || !recycleAvailable || !quote || !copy || recycleLock.current) return;
      if (!window.confirm(`Recycler un doublon de ${card.name} pour ${copy.base_value} Zen ?`)) return;
      recycleLock.current = true; setRecycling(copy.copy_id);
      try {
        const current = await getBeta2Client().auth.getSession();
        if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
        await recycleBeta2Selection(quote, [copy.copy_id]);
        playZenkaiSound("coin");
        toast.success(`Doublon recyclé · +${copy.base_value} Zen`);
      } catch { toast.error("Recyclage non confirmé. Vérifie ton solde et ta collection."); }
      finally {
        try { await Promise.all(["collection", "game", "profile", "beta2-recycle-quote", "beta2-albums", "beta2-missions", "beta2-notifications"].map(key => queryClient.invalidateQueries({queryKey:[key,userId]}))); }
        finally { recycleLock.current = false; setRecycling(null); }
      }
      return;
    }
    if (localCollection) {
      if (!catalogueReady || recycling || !guestOwned.data || !cards.data || !plus.data || plus.isError || (session && (!accountPlus.state || accountPlus.error))) return;
      const copy = guestDuplicates(guestOwned.data, cards.data).find((row) => row.card_id === card.id);
      if (!copy) {
        toast.error("Ce doublon n'est plus disponible. Actualise la collection.");
        void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
        return;
      }
      const base = getCardRecycleValue(card);
      const value = base + plusRecycleBonus(base, localBonus);
      if (!window.confirm(`Recycler un doublon de ${card.name} pour ${value} Zen locaux ?`)) return;
      setRecycling(copy.id);
      try {
        const gained = recycleGuestCollection([copy.id], cards.data, { total: value }, session ? getSubscriptionTier(getPlus(session.user.id, false)) : undefined);
        notifyGameSuccess(notificationScope(session?.user.id ?? null, guest), "collection", `Doublon recyclé · +${gained} Zen locaux`);

      } catch (error) {
        toast.error(error instanceof Error ? `Recyclage impossible : ${error.message}` : "Recyclage impossible.");
      } finally {
        setRecycling(null);
        void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
      }
      return;
    }
  }
  const [filter, setFilter] = useState<Filter>("all");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "all" | "manga">("all");
  const [animeSearch, setAnimeSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(60);
  const [sort, setSort] = useState<CollectionSort>("owned-rarest");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [showUnowned, setShowUnowned] = useState(false);
  function selectCategory(next: Filter) {
    setFilter(next);
    setVisibleCount(60);

    if ((next === "christmas" || next === "plage") && filter !== next) {
      setRarityFilter("all");
      setAnimeSearch("");
      setFavoritesOnly(false);
    }
  }

  const { favoriteCardIds, error: favoriteError } = useFavoriteCards();
  const favoriteIds = useMemo(() => new Set(favoriteCardIds), [favoriteCardIds]);

  const catalog = useMemo(() => [
    ...(cards.data ?? (localCollection ? [
      ...(displayCatalogue ?? []).filter(
        card => !isChristmasCardId(card.id)
      ),
      ...CHRISTMAS_OFFERS.map(offer => offer.card),
    ] : [])),
    ...(localCollection ? CUSTOM_TRANSCENDANCE_CARDS
      .filter((card) => guestOwned.data?.some((row) => row.card_id === card.id))
      .map(customTranscendanceAsCard) : []),
  ], [cards.data, displayCatalogue, localCollection, guestOwned.data]);
  const ownedSecretIds = useMemo(() => new Set((ownedRows ?? []).map(row => row.card_id)), [ownedRows]);
  const visibleCatalog = useMemo(() => catalog.filter(card => card.rarity !== "secrete" || ownedSecretIds.has(card.id)), [catalog, ownedSecretIds]);
  const visibleRarities = RARITY_ORDER.filter(rarity => rarity !== "secrete" || visibleCatalog.some(card => card.rarity === "secrete"));
  const entries = useMemo(() => collectionEntries(
    visibleCatalog,
    ownedRows ?? [],
    new Set(CUSTOM_TRANSCENDANCE_CARDS.map((card) => card.id)),
  ), [visibleCatalog, ownedRows]);
  const lockedMarket = useMarketLockedCopies(userId ?? "", beta2 && !!ownedRows, false);
  const availableEntries = useMemo(() => {
    if (!beta2 || !lockedMarket.isSuccess || lockedMarket.isError || !lockedMarket.data) return undefined;
    return availableCollectionCounts(ownedRows ?? [], lockedMarket.data, new Set(CUSTOM_TRANSCENDANCE_CARDS.map(card => card.id)));
  }, [beta2, ownedRows, lockedMarket.data, lockedMarket.isSuccess, lockedMarket.isError]);
  function displayCount(entry: CollectionEntry) {
    if (!beta2) return entry.count || undefined;
    if (!availableEntries) return undefined;
    return availableEntries.get(collectionFormKey(entry.card.id, entry.transcended, entry.customTranscendance)) ?? 0;
  }
  const packEntries = useMemo(() => entries.filter((entry) => {
    if (filter === "all") return true;

    if (filter === "christmas") {
      return isChristmasCardId(entry.card.id);
    }
    if (filter === "plage") return isBeachCardId(entry.card.id);

    return filter === "shonen"
      ? entry.card.category === "shonen"
      : inPack(entry.card, filter);
  }), [entries, filter]);

  const christmasView = !albumView && filter === "christmas";
  const beachView = !albumView && filter === "plage";

  const christmasIds = new Set(
    CHRISTMAS_OFFERS.map(offer => offer.card.id)
  );

  const christmasTotal = christmasIds.size;

  const christmasOwned = new Set(
    (ownedRows ?? [])
      .filter(row => christmasIds.has(row.card_id))
      .map(row => row.card_id)
  ).size;
  const rarityCounts = useMemo(() => {
    const counts = new Map<Rarity, number>();
    for (const entry of packEntries) {
      if (entry.count) counts.set(entry.rarity, (counts.get(entry.rarity) ?? 0) + 1);
    }
    return counts;
  }, [packEntries]);
  const termeRecherche = searchKey(animeSearch);
  const matchesSearch = useMemo(() => createCatalogueSearch(
    termeRecherche, [
      ...(cards.data ?? displayCatalogue ?? []).map(card => card.series ?? ""),
      ...packEntries.map(entry => entry.card.series ?? ""),
    ]
  ), [termeRecherche, cards.data, displayCatalogue, packEntries]);
  const mangaEntries = mangaAvailable && !mangaQuery.isError && !mangaQuery.isPlaceholderData ? allMangaCards(mangaQuery.data).filter(entry => filter === "all" || (filter !== "plage" && entry.packs.includes(filter))) : [];
  const mangaOwned = mangaEntries.filter(entry => entry.serial !== null).length;
  const mangaFiltered = mangaEntries.filter(entry => (rarityFilter === "all" || rarityFilter === "manga") && !duplicatesOnly && (!favoritesOnly || favoriteIds.has(entry.card.id)) && matchesSearch(entry.card.series, entry.card.name));
  const mangaList = mangaFiltered.filter(entry => showUnowned || entry.serial !== null);
  const mangaOwnedInView = mangaFiltered.filter(entry => entry.serial !== null).length;
  const mangaTotalOwned = mangaQuery.isError || mangaQuery.isPlaceholderData || !mangaAvailable ? 0 : allMangaCards(mangaQuery.data).filter(entry => entry.serial !== null).length;
  const filtered = useMemo(() => packEntries.filter((entry) => {
    const correspondRarete = rarityFilter === "all" || entry.rarity === rarityFilter;
    const correspondFavori = !favoritesOnly || favoriteIds.has(entry.card.id);
    if (!correspondRarete || !correspondFavori || (duplicatesOnly && entry.count < 2)) return false;
    return matchesSearch(entry.card.series ?? "", entry.card.name ?? "");
  }), [packEntries, rarityFilter, favoritesOnly, favoriteIds, matchesSearch, duplicatesOnly]);
  const list = useMemo(() => sortCollectionEntries(
    filterCollectionOwnership(
      filtered,
      christmasView || beachView || showUnowned
    ),
    sort
  ), [filtered, christmasView, beachView, showUnowned, sort]);
  const combinedList = [...mangaList.map(entry => ({ kind: "manga" as const, entry })), ...list.map(entry => ({ kind: "classic" as const, entry }))].sort((a,b) => {
    if (a.kind === b.kind) return 0;
    const manga = a.kind === "manga" ? a.entry : b.kind === "manga" ? b.entry : null;
    const classic = a.kind === "classic" ? a.entry : b.kind === "classic" ? b.entry : null;
    if (!manga || !classic) return 0;
    const direction = a.kind === "manga" ? 1 : -1;
    const owned = manga.serial !== null ? 1 : 0;
    if (sort === "owned-rarest" && Boolean(owned) !== Boolean(classic.count)) return direction * (owned ? -1 : 1);
    if (sort === "duplicates") return direction * (classic.count - owned || 1);
    return direction * (sort === "rarest" || sort === "owned-rarest" ? -1 : 1);
  });
  const recycleGroups = useMemo(() => guestRecycleGroups(
    guestOwned.data ?? [], cards.data ?? [], localBonus,
  ), [guestOwned.data, cards.data, localBonus]);
  const duplicateCount = beta2
    ? onlineQuote.data?.count ?? 0
    : [...recycleGroups.values()].reduce(
        (sum, group) => sum + group.copies.length, 0
      );
  // ZENKAI - Reconnaissance des Transcendances personnalisees.
  const catalogIds = useMemo(() => new Set([
    ...(cards.data ?? []).map((card) => card.id),
    ...CUSTOM_TRANSCENDANCE_CARDS.map((card) => card.id),
  ]), [cards.data]);
  const missingMetadata = !!guestOwned.data?.some((row) =>
    !row.transcended && !row.customTranscendance && !catalogIds.has(row.card_id),
  );
  const localRecycleAvailable = localCollection && !!cards.data && !!guestOwned.data && !!plus.data &&
    !cards.isError && !guestOwned.isError && !plus.isError && (!session || (!!accountPlus.state && !accountPlus.error)) && !missingMetadata;

  const recycleAvailable = beta2
    ? !!userId && catalogueReady &&
      !!onlineOwned.data && !onlineOwned.isError &&
      !!onlineQuote.data && !onlineQuote.isError &&
      !onlineQuote.isFetching &&
      onlineQuote.data.count > 0
    : localRecycleAvailable;
  function sellCopy(card: Card, transcended: boolean) {
    if (!catalogueReady) {
      toast.error("Actualisation du catalogue nécessaire.");
      return;
    }
    if (card.rarity === "secrete") return;
    if (isEventExclusiveCardId(card.id)) {
      toast.error("Cette carte événementielle ne peut pas être vendue.");
      return;
    }
    const copy = ownedRows?.filter((row) =>
      row.card_id === card.id &&
      Boolean(
        row.transcended ||
        ("customTranscendance" in row && row.customTranscendance) ||
        isTranscendanceCatalogCard(card)
      ) === transcended
    ).sort((a, b) =>
      Date.parse(b.obtained_at) - Date.parse(a.obtained_at) ||
      b.id.localeCompare(a.id)
    )[0];

    if (!copy) {
      toast.error("Cette copie n'est plus disponible. Actualise la collection.");
      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
      return;
    }

    setSaleCopyId(copy.id);
  }
  const ownedInView = list.filter((entry) => entry.count > 0).length;
  const albumCatalog = useMemo(() => [...new Map([
    ...(cards.data ?? []),
    ...(beta2 ? [] : CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard)),
  ].filter(card => card.rarity !== "secrete" || ownedSecretIds.has(card.id)).map((card) => [card.id, card])).values()], [cards.data, beta2, ownedSecretIds]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 max-sm:px-3 max-sm:pt-4 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-black max-sm:text-2xl sm:text-4xl">Ma Collection</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {christmasView
              ? ownedRows
                ? `${christmasOwned} / ${christmasTotal} cartes Noël obtenues`
                : "Chargement de la collection Noël…"
              : !cards.data
                ? `${ownedRows?.length ?? 0} cartes locales · Catalogue en cours de chargement`
                : `${ownedInView + mangaOwnedInView} / ${filtered.length + mangaFiltered.length} formes · ${(ownedRows?.length ?? 0) + mangaTotalOwned} cartes au total`}
          </p>
        </div>
        {(christmasView || cards.data) && (
          <Progress
            value={christmasView ? christmasOwned : ownedInView + mangaOwnedInView}
            total={christmasView ? christmasTotal : filtered.length + mangaFiltered.length}
            className="max-w-20 sm:max-w-xs"
          />
        )}
      </div>

      {!session && !guest && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/60 p-4">
          <p className="text-sm text-muted-foreground">
            Ta collection est enregistrée localement sur cet appareil, même après connexion.
          </p>
          <Button variant="glass" asChild>
            <Link to="/auth">Se connecter</Link>
          </Button>
        </div>
      )}
      {beta2 && <p className="mt-5 text-sm text-muted-foreground">
        Collection synchronisée avec ton compte Zenkai.
      </p>}
      {beta2 && (onlineOwned.isError || onlineQuote.isError) &&
        <p role="alert" className="mt-3 text-sm text-destructive">
          Données serveur indisponibles.
          <Button variant="link" onClick={() => {
            void onlineOwned.refetch();
            void onlineQuote.refetch();
          }}>Réessayer</Button>
        </p>
      }
      {localCollection && <p className="mt-5 text-sm text-muted-foreground">Collection locale sur cet appareil, disponible avec ou sans compte connecté. Le marché local est fictif.</p>}
      {localCollection && (guestOwned.isError || plus.isError) && <p role="alert" className="mt-3 text-sm text-destructive">Collection ou état Zenkai+ local indisponible : vérifie le stockage du navigateur.</p>}
      {localCollection && session && accountPlus.error && <p role="alert" className="mt-3 text-sm text-destructive">État Zenkai+ du profil indisponible : vérifie le stockage du navigateur.</p>}
      {!cards.data && displayCatalogue && (
        <p role="status" className="mt-3 text-xs text-muted-foreground">
          {cards.isError
            ? "Catalogue en cache · consultation uniquement."
            : "Affichage rapide depuis le cache · actualisation en cours."}
        </p>
      )}
      {cards.isError && <p role="alert" className="mt-3 text-sm text-destructive">Catalogue indisponible. <Button variant="link" onClick={() => cards.refetch()}>Réessayer</Button></p>}
      {localCollection && cards.data && missingMetadata && <p role="alert" className="mt-3 text-sm text-destructive">Certaines cartes locales sont absentes du catalogue : recyclage global indisponible.</p>}

      <div role="group" aria-label="Vue de la collection" className="mt-6 flex gap-2 max-sm:mt-4 max-sm:[&>button]:min-w-0 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-2 max-sm:[&>button]:text-xs">
        <Button variant={!albumView ? "hero" : "glass"} aria-pressed={!albumView} onClick={() => setAlbumView(false)}>Grille classique</Button>
        <Button variant={albumView ? "hero" : "glass"} aria-pressed={albumView} onClick={() => setAlbumView(true)}>Album par Anime</Button>
      </div>
      {albumView ? (
        cards.data && ownedRows ? <AnimeAlbum cards={albumCatalog} copies={ownedRows} userId={beta2 ? userId ?? null : null} /> :
          <p className="mt-6 text-sm text-muted-foreground">Chargement du catalogue et de la collection…</p>
      ) : <>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden">
        <label className="min-w-0 space-y-1">
          <span className="text-xs font-bold text-muted-foreground">Catégorie</span>
          <select
            value={filter}
            onChange={(event) => {
              const selected = FILTERS.find(f => f.id === event.target.value);
              if (selected) selectCategory(selected.id);
            }}
            className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-2 text-base"
          >
            {FILTERS.filter(f => beta2 || f.id !== "plage").map(f => (
              <option key={f.id} value={f.id}>{f.label}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0 space-y-1">
          <span className="text-xs font-bold text-muted-foreground">Rareté</span>
          <select
            value={rarityFilter}
            onChange={(event) => setRarityFilter(event.target.value as Rarity | "all" | "manga")}
            className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-2 text-base"
          >
            {(["all", ...visibleRarities, ...(mangaAvailable ? ["manga" as const] : [])] as const).map(rarity => (
              <option key={rarity} value={rarity}>
                {rarity === "all" ? "Toutes" : rarity === "manga" ? "Manga" : RARITY[rarity].label} ({rarity === "all" ? packEntries.filter(entry => entry.count > 0).length + mangaOwned : rarity === "manga" ? mangaOwned : rarityCounts.get(rarity) ?? 0})
              </option>
            ))}
          </select>
        </label>
      </div>
      <div aria-label="Filtrer par pack" className="mt-6 hidden max-w-full gap-2 overflow-x-auto pb-2 sm:flex sm:flex-wrap sm:overflow-visible">
        {FILTERS.filter(f => beta2 || f.id !== "plage").map((f) => (
          <Button variant="ghost"
            key={f.id}
            onClick={() => selectCategory(f.id)}
            aria-pressed={filter === f.id}
            className={cn(
              "h-auto min-h-11 shrink-0 rounded-md border border-border px-3 py-2 text-xs font-semibold transition-colors",
              f.id === "plage"
                ? filter === f.id ? "border-teal-300 bg-teal-950 text-teal-100" : "border-teal-400/40 text-teal-300"
                : f.id === "christmas"
                ? filter === f.id
                  ? "border-amber-400 bg-emerald-950 text-amber-200 shadow-[0_0_12px_rgba(212,175,55,0.25)]"
                  : "border-amber-400/40 text-amber-300 hover:bg-emerald-950/60"
                : filter === f.id
                  ? "bg-surface-raised text-foreground"
                  : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f.id === "christmas" && (
              <Gift aria-hidden className="size-4 shrink-0" />
            )}
            {f.label}
          </Button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 max-sm:mt-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2">
        <label htmlFor="collection-sort" className="text-sm font-bold max-sm:col-span-2 max-sm:text-xs">Trier la collection</label>
        <select id="collection-sort" value={sort} onChange={(event) => setSort(event.target.value as CollectionSort)} className="rounded-lg border border-primary/30 bg-surface px-3 py-2 text-sm max-sm:col-span-2 max-sm:min-h-11 max-sm:w-full max-sm:min-w-0 max-sm:text-base">
          <option value="owned-rarest">Possédées d'abord · Plus rare → Commune</option>
          <option value="rarest">Rareté : Plus rare → Commune</option>
          <option value="commonest">Rareté : Commune → Plus rare</option>
          <option value="value">Valeur Zen (Plus chères en premier)</option>
          <option value="duplicates">Doublons (×N)</option>
          <option value="recent">Récemment obtenues</option>
        </select>
        <Button variant={favoritesOnly ? "hero" : "glass"} className="max-sm:min-h-11 max-sm:px-2 max-sm:text-xs" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}>★ {favoriteError ? "Favoris indisponibles" : "Favoris uniquement"}</Button>
        <Button variant={duplicatesOnly ? "hero" : "glass"} className="max-sm:min-h-11 max-sm:px-2 max-sm:text-xs" aria-pressed={duplicatesOnly} onClick={() => { setDuplicatesOnly(!duplicatesOnly); setVisibleCount(60); }}>Doublons uniquement</Button>
        <Button variant="glass" aria-label="Recycler" className="max-sm:min-h-11 max-sm:px-2 max-sm:text-xs" disabled={!recycleAvailable} onClick={() => setRecycleOpen(true)}>
          <Recycle className="size-4" /> Recycler <span className="rounded-full bg-primary/20 px-2 py-0.5 text-xs text-primary">{recycleAvailable ? duplicateCount > 99 ? "99+" : duplicateCount : "—"}</span>
        </Button>
      </div>
      <div role="group" aria-label="Filtrer par rareté" className="mt-4 hidden max-w-full gap-2 overflow-x-auto pb-2 sm:flex sm:flex-wrap sm:overflow-visible">
        {(["all", ...visibleRarities, ...(mangaAvailable ? ["manga" as const] : [])] as const).map((rarity) => (
          <Button key={rarity} variant={rarityFilter === rarity ? "hero" : "glass"} size="sm" className="min-h-11 shrink-0 sm:min-h-0" aria-pressed={rarityFilter === rarity} onClick={() => setRarityFilter(rarity)}>
            {rarity === "all" ? "Toutes" : rarity === "manga" ? "Manga" : RARITY[rarity].label} {rarity === "all" ? packEntries.filter((entry) => entry.count > 0).length + mangaOwned : rarity === "manga" ? mangaOwned : rarityCounts.get(rarity) ?? 0}
          </Button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Compteurs : formes différentes possédées, après filtre de catégorie.</p>

      {!christmasView && !beachView && (
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={showUnowned}
            onChange={(event) => {
              setShowUnowned(event.target.checked);
              setVisibleCount(60);
            }}
            className="size-4 accent-amber-400"
          />
          Afficher aussi les cartes non obtenues
        </label>
      )}
      <div className="mt-3 flex items-center gap-2 max-w-md">
        <input
          type="text"
          value={animeSearch}
          onChange={(e) => setAnimeSearch(e.target.value)}
          placeholder="Rechercher par nom d'animé (ex : Naruto, Demon Slayer...)"
          className="w-full min-w-0 rounded-xl border border-border bg-surface-raised px-3.5 py-2 text-sm max-sm:min-h-11 max-sm:text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
        {animeSearch && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAnimeSearch("")}
          >
            Effacer
          </Button>
        )}
      </div>

      {christmasView && (
        <section className="mt-6 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-emerald-950 via-slate-950 to-red-950 p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <Gift className="size-8 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-black text-amber-200 sm:text-2xl">
                Collection Noël 2026
              </h2>
              <p className="mt-1 text-xs text-emerald-100/80 sm:text-sm">
                Cartes exclusives de la boutique Zenkai
              </p>
            </div>
          </div>

          {ownedRows && (
            <>
              <div className="mt-4 flex items-center justify-between gap-2 text-sm font-bold text-amber-200">
                <span>{christmasOwned} / {christmasTotal} cartes obtenues</span>
                <span>{christmasTotal ? Math.round(christmasOwned / christmasTotal * 100) : 0} %</span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-300 to-red-500 transition-all"
                  style={{
                    width: christmasTotal
                      ? `${christmasOwned / christmasTotal * 100}%`
                      : "0%",
                  }}
                />
              </div>
            </>
          )}

          <Button variant="glass" className="mt-4 border-amber-400/40 text-amber-200" asChild>
            <Link to="/boutique">
              <Gift className="size-4" /> Voir la boutique
            </Link>
          </Button>
        </section>
      )}

      {beachView && <section className="mt-6 rounded-2xl border border-teal-400/40 bg-gradient-to-br from-teal-950 to-slate-950 p-4 text-teal-100"><h2 className="font-display text-xl font-black">Collection Plage 2027</h2><p className="mt-2">{packEntries.filter(entry => entry.count > 0).length} / {packEntries.length} cartes obtenues</p><Button variant="glass" className="mt-3" asChild><Link to="/boutique">Voir la boutique</Link></Button></section>}

       {christmasView && cards.data && list.length === 0 && mangaList.length === 0 && (
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Aucune carte Noël ne correspond aux filtres sélectionnés.
        </p>
      )}

      {!christmasView && cards.data && ownedRows &&
        ownedRows.length > 0 && list.length === 0 && mangaList.length === 0 && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Aucune carte ne correspond aux filtres sélectionnés.
        </p>
      )}

      {!christmasView && ownedRows && ownedRows.length === 0 && mangaTotalOwned === 0 && (
        <div className="mt-10 rounded-2xl border border-border bg-surface/60 p-8 text-center">
          <p className="font-display text-lg font-bold">Ta collection est vide</p>
          <p className="mt-1 text-sm text-muted-foreground">Ouvre ton premier booster pour obtenir 5 cartes.</p>
          <Button variant="hero" className="mt-5 rounded-full" asChild>
            <Link to="/">Ouvrir un booster</Link>
          </Button>
        </div>
      )}

      <div className="isolate mt-8 grid grid-cols-2 gap-2.5 max-sm:mt-4 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
        {combinedList.slice(0, visibleCount).map((item, index) => {
          if (item.kind === "manga") {
            const {card,serial,issued} = item.entry;
            return <div key={card.id} className="flex min-w-0 flex-col items-center gap-2"><MangaCardView card={card} serial={serial} issued={issued} zoomable collectionGrid /><span className="text-center text-xs font-bold">Manga</span></div>;
          }
          const entry = item.entry;
          const { card, count, rarity } = entry;
          const evolved = rarity === "transcendance";
          return <div key={`${card.id}-${rarity}`} className="flex flex-col items-center gap-2">
            <CollectionArtwork immediate={index < 12}>
              <MemoCollectionCard card={card} count={displayCount(entry)} locked={!count} transcended={entry.transcended} customTranscendance={entry.customTranscendance} />
              {favoriteIds.has(card.id) && <span role="img" aria-label="Carte favorite" className="pointer-events-none absolute right-2 top-2 z-40 rounded-full bg-background/80 p-1.5"><Heart aria-hidden className="size-4 fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]" /></span>}
            </CollectionArtwork>
            {isBeachCardId(card.id) && <span className="rounded-full border border-teal-400/40 bg-teal-950/60 px-2 py-1 text-[10px] font-bold text-teal-200">{count > 0 ? "Plage · Obtenue" : "Plage · Non obtenue"}</span>}
             {isChristmasCardId(card.id) && (
              <span className={cn(
                "rounded-full border px-2 py-1 text-center text-[10px] font-bold",
                count > 0
                  ? "border-emerald-400/40 bg-emerald-950/60 text-emerald-300"
                  : "border-amber-400/20 bg-surface text-amber-200/70",
              )}>
                {count > 0 ? "Noël · Obtenue" : "Noël · Non obtenue"}
              </span>
            )}
            {catalogueReady || isEventExclusiveCardId(card.id) ? (
              <CardValues catalog={catalog} entry={entry} bonus={localCollection ? localBonus : "free"} />
            ) : (
              <p className="text-center text-[10px] text-muted-foreground">
                Valeurs en cours d'actualisation
              </p>
            )}
            {!!count && <Button variant="glass" size="sm" disabled={!catalogueReady && !isEventExclusiveCardId(card.id)} aria-label={`Détails ${card.name}${evolved ? " transcendée" : ""}`} onClick={() => setDetail(entry)} className="w-full">Détails</Button>}
{!!count && card.rarity !== "secrete" && !isEventExclusiveCardId(card.id) && <Button variant="hero" size="sm" disabled={!catalogueReady} aria-label={`Vendre ${card.name}${entry.rarity === "transcendance" ? " transcendée" : ""}`} onClick={() => sellCopy(card, entry.rarity === "transcendance")} className="w-full">Vendre</Button>}
            {beta2 && count > 1 && !evolved && entry.rarity !== "transcendance" && onlineRecycleByCard.has(card.id) && <Button variant="glass" size="sm" disabled={!recycleAvailable || !!recycling} onClick={() => recycle(card)} className="h-auto w-full whitespace-normal text-[10px]"><Recycle className="size-3" /> Recycler · +{onlineRecycleByCard.get(card.id)?.base_value} Zen</Button>}
            {localCollection && count > 1 && !evolved && !isEventExclusiveCardId(card.id) && card.rarity !== "duo" && card.rarity !== "secrete" && <Button variant="glass" size="sm" disabled={!catalogueReady || !!recycling || !plus.data || plus.isError || (!!session && (!accountPlus.state || accountPlus.error))} onClick={() => recycle(card)} className="h-auto w-full whitespace-normal text-[10px]"><Recycle className="size-3" /> {catalogueReady
                ? `Recycler · +${getCardRecycleValue(card) + plusRecycleBonus(getCardRecycleValue(card), localBonus)} Zen locaux`
                : "Recyclage en attente"}</Button>}
          </div>;
        })}
      </div>
      {combinedList.length > visibleCount && <div className="mt-6 flex justify-center"><Button variant="glass" onClick={() => setVisibleCount(n => n + 60)}>Afficher plus ({combinedList.length - visibleCount})</Button></div>}
      </>}
      {detail && <Dialog open onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto border-primary/40 bg-surface p-3 sm:p-6">
          <DialogHeader>
            <DialogTitle>{cardIdentity(detail.card, detail.transcended).name}</DialogTitle>
            <DialogDescription>{detail.card.description || RARITY[detail.rarity].label}{(beta2 ? (displayCount(detail) ?? 0) <= 1 : displayCount(detail) === undefined) ? "" : ` · ×${displayCount(detail)}`}</DialogDescription>
          </DialogHeader>
          <div className="mx-auto w-36"><ZoomableCollectionCard allowSecretReplay={false} card={detail.card} transcended={detail.transcended} customTranscendance={detail.customTranscendance} count={displayCount(detail)} /></div>
          {(catalogueReady || isEventExclusiveCardId(detail.card.id)) &&
            <CardValues catalog={catalog} entry={detail} bonus={localCollection ? localBonus : "free"} />}
          {detail.count > 0 && detail.card.rarity !== "secrete" && !isEventExclusiveCardId(detail.card.id) && <Button variant="hero" disabled={!catalogueReady} onClick={() => { setDetail(null); sellCopy(detail.card, detail.rarity === "transcendance"); }}>Vendre</Button>}
        </DialogContent>
      </Dialog>}
      {localCollection && recycleOpen && recycleAvailable && cards.data && guestOwned.data && plus.data && <RecycleDialog
        cards={cards.data}
        copies={guestOwned.data}
        active={localBonus}
        userId={session?.user.id ?? null}
        onClose={() => setRecycleOpen(false)}
      />}
      {beta2 && recycleOpen && userId && onlineQuote.data &&
        <Beta2RecycleDialog
          userId={userId}
          quote={onlineQuote.data}
          onClose={() => setRecycleOpen(false)}
        />
      }
      {catalogueReady && saleCopyId && <MarketSaleDialog
        cards={catalog}
        copies={ownedRows ?? []}
        onlineUserId={beta2 ? userId : undefined}
        onOnlinePublished={listing => toast.success(`${listing.cardName} mise en vente sur le marché.`, { description: <Link to="/market" hash={listing.kind === "auction" ? "encheres" : ""}>Voir l’annonce</Link> })}
        initialCopyId={saleCopyId}
        onClose={() => setSaleCopyId(null)}
        onPublished={(listing) => toast.success( `${listing.cardName} mise en vente sur le marché${beta2 ? "" : " fictif"}.`, {
          description: <Link to="/market" hash={listing.kind === "auction" ? "encheres" : ""}>Voir l'annonce</Link>,
        })}
      />}
    </div>
  );
}

function RecycleDialog({ cards, copies, active, userId, onClose }: {
  cards: Card[];
  copies: GuestOwnedRow[];
  active: SubscriptionTier;
  userId: string | null;
  onClose: () => void;
}) {
  const { session, guest } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const queryClient = useQueryClient();
  const groups = guestRecycleGroups(copies, cards, active);
  const [selected, setSelected] = useState<Set<CatalogRarity>>(() =>
    new Set(DEFAULT_RECYCLE_RARITIES.filter((rarity) => groups.has(rarity))),
  );
  const rarities = RECYCLABLE_RARITIES.filter((rarity) => selected.has(rarity));
  const selectedCopies = rarities.flatMap((rarity) => groups.get(rarity)?.copies ?? []);
  const total = rarities.reduce((sum, rarity) => sum + (groups.get(rarity)?.gain ?? 0), 0);

  function submit() {
    try {
      const gain = recycleGuestCollection(selectedCopies.map((copy) => copy.id), cards, { rarities, total }, userId ? getSubscriptionTier(getPlus(userId, false)) : undefined);

      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
      onClose();
      notifyGameSuccess(notificationsScope, "collection", `${selectedCopies.length} doublons recyclés ! +${gain} Zen ajoutés`);
    } catch (error) {
      toast.error(error instanceof Error ? `Recyclage impossible : ${error.message}` : "Recyclage impossible.");
      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
      void queryClient.invalidateQueries({ queryKey: ["guest-plus"] });
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-primary/40 bg-surface">
      <DialogHeader>
        <DialogTitle>Recycler les doublons</DialogTitle>
        <DialogDescription>La copie locale la plus ancienne de chaque carte est conservée. Les Transcendances sont exclues.</DialogDescription>
      </DialogHeader>
      {active !== "free" && <p className="text-sm font-bold text-amber-400">+{SUBSCRIPTION_TIERS[active].recyclePercent} % Bonus {SUBSCRIPTION_TIERS[active].name}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {RECYCLABLE_RARITIES.map((rarity) => {
          const group = groups.get(rarity);
          const count = group?.copies.length ?? 0;
          return <button
            key={rarity}
            type="button"
            disabled={!count}
            aria-pressed={selected.has(rarity) && count > 0}
            onClick={() => setSelected((previous) => {
              const next = new Set(previous);
              if (next.has(rarity)) next.delete(rarity); else next.add(rarity);
              return next;
            })}
            className={cn("rounded-xl border bg-background p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              selected.has(rarity) && count ? "border-primary bg-primary/10" : "border-border")}
          >
            <span className={cn("block text-sm font-bold", RARITY[rarity].text)}>{RARITY[rarity].label}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{count ? `×${count}` : "aucun"}</span>
            <span className="mt-1 block text-sm font-semibold text-primary">+{(group?.gain ?? 0).toLocaleString("fr-FR")} Zen</span>
          </button>;
        })}
      </div>
      <div className="flex flex-wrap justify-between gap-3">
        <Button variant="glass" onClick={onClose}>Annuler</Button>
        <Button variant="hero" disabled={!selectedCopies.length} onClick={submit}>Recycler {selectedCopies.length} doublons · +{total.toLocaleString("fr-FR")} Zen</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

function CardValues(props: Parameters<typeof TradableCardValues>[0]) {
  if (isEventExclusiveCardId(props.entry.card.id)) {
    return (
      <div className="w-full rounded-xl border border-amber-400/30 bg-amber-500/5 p-2 text-center">
        <p className="text-[11px] font-bold text-amber-300">
          Exclusivité événementielle
        </p>
        <p className="mt-1 text-[10px] text-muted-foreground">
          Non revendable · Non échangeable · Non recyclable
        </p>
      </div>
    );
  }
  return <TradableCardValues {...props} />;
}

function TradableCardValues({ entry, bonus, catalog }: {
  entry: CollectionEntry;
  bonus: SubscriptionTier;
  catalog: readonly Card[];
}) {
  const premium =
    entry.rarity === "duo" ||
    entry.rarity === "transcendance";

  const quotes = useMarketQuoteIndex();

  const quote = quotes.data?.get(
    marketQuoteKey(
      entry.card,
      entry.rarity === "transcendance",
    )
  );


  const reference = quote?.current_price ?? (premium
    ? getMarketReferencePrice(entry.card, {
        catalog,
        transcended: entry.rarity === "transcendance",
      })
    : getCardMarketPrice({
        ...entry.card,
        rarity: entry.rarity,
      }));
  const priced = { ...entry.card, rarity: entry.rarity };
  const recycle = getCardRecycleValue(priced);
  const value = recycle + plusRecycleBonus(recycle, bonus);
  return <div className="w-full text-center text-xs">
    {getCardPopularityFactor(entry.card) >= 1.4 && <span className="inline-block rounded-full bg-amber-400/15 px-2 py-0.5 font-semibold text-amber-400">Populaire 🔥</span>}
    <p className="mt-1 font-bold text-primary">
      {quote ? "Cote officielle" : "Estimation locale"} : {
        reference === null
          ? "Indisponible"
          : `${reference.toLocaleString("fr-FR")} Zen`
      }
    </p>
    <p className="text-muted-foreground">Recyclage local : {value.toLocaleString("fr-FR")} Zen{entry.rarity === "transcendance" ? " · non recyclable" : bonus !== "free" ? ` · ${SUBSCRIPTION_TIERS[bonus].name}` : ""}</p>
  </div>;
}

function Progress({ value, total, className }: { value: number; total: number; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full bg-gradient-primary transition-all" style={{ width: total ? `${(value / total) * 100}%` : "0%" }} />
    </div>
  );
}


/** ZENKAI - Chargement progressif de la collection. */
function CollectionArtwork({
  immediate,
  children,
}: {
  immediate: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(immediate);

  useEffect(() => {
    if (loaded) return;

    if (
      immediate ||
      typeof IntersectionObserver === "undefined"
    ) {
      setLoaded(true);
      return;
    }

    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLoaded(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: "400px 0px",
        threshold: 0,
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [immediate, loaded]);

  return (
    <div ref={ref} className="relative w-full">
      {loaded || immediate ? children : (
        <div
          aria-hidden="true"
          className="aspect-[5/7] w-full rounded-2xl border border-white/5 bg-surface-raised"
        />
      )}
    </div>
  );
}
