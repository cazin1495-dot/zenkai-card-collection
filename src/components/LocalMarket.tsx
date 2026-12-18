import { searchKey, createCatalogueSearch } from "@/lib/catalogue-search";
import { marketQuotesOptions, marketQuoteKey, type Quote } from "@/lib/market-quotes";
import { settleGuestMarketWithQuotes } from "@/lib/market-settlement";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NOTIFICATION_NAVIGATION_EVENT } from "@/lib/notifications";

function marketTabFromHash(hash: string): "fixed" | "auction" | "my-sales" | "my-auctions" {
  switch (hash) {
    case "#encheres": return "auction";
    case "#mes-ventes": return "my-sales";
    case "#mes-encheres": return "my-auctions";
    default: return "fixed";
  }
}
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Gavel, Gem, Plus, ShoppingBag, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { notificationScope } from "@/lib/notifications";
import { notifyGameSuccess, notifyGameInfo } from "@/lib/game-notify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MarketSaleDialog } from "@/components/MarketSaleDialog";
import { AnimeCard } from "@/components/AnimeCard";
import { cardsQuery } from "@/lib/queries";
import { useRarityOverrides } from "@/hooks/use-rarity-overrides";
import { DEMON_SLAYER_MYTHIC_CARDS, getCardMarketPrice, getCardPopularityFactor, normalizeCatalogCard, RARITY, subscribeUserRarityOverrides, type Card, type BaseRarity } from "@/lib/cards";
import { getGuestCollection, getGuestState } from "@/lib/guest-collection";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";
import {
  bidOnGuestListing,
  buyoutGuestAuction,
  buyGuestListing,
  cancelGuestListing,
  auctionCountdown,
  ensureGuestAuctions,
  getGuestMarket,
  initializeGuestMarket,
  minimumAuctionBid,
  restockGuestMarket,
  type MarketListing,
} from "@/lib/guest-market";

import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { readBeta2Collection } from "@/lib/player-data.beta2";
import { gameQuery } from "@/lib/game";
import { readBeta2Market, buyBeta2Listing, bidBeta2Listing, buyoutBeta2Auction, cancelBeta2Listing, MARKET_PAGE_SIZE, type Beta2Listing } from "@/lib/market.beta2";

const beta2 = import.meta.env.MODE === "beta2";
const MarketAnimeCard = memo(AnimeCard);
type MarketSnapshot = ReturnType<typeof getGuestMarket>;

// Ce modele est destine exclusivement au rendu, jamais aux transactions locales.
function viewListing(row: Beta2Listing, userId: string): MarketListing {
  const mine = row.seller_id === userId;
  return {
    id: row.id, seller: mine ? "guest" : "npc", sellerName: row.seller_name,
    kind: row.kind, cardId: row.card_id, cardName: row.card_name, rarity: row.rarity,
    copy: row.card_form === "awakened" ? {
      id: row.copy_id, card_id: row.card_id, obtained_at: row.created_at,
      transcended: true, awaken_attempted: true,
    } : null,
    price: row.price, endAt: row.kind === "fixed" ? (row.expires_at ? Date.parse(row.expires_at) : null) : (row.auction_ends_at ? Date.parse(row.auction_ends_at) : null),
    npcAt: null, rivalAt: null, buyoutPrice: row.buyout_price,
    bid: row.auction_bid, bidCount: row.auction_bid_count,
    bidder: row.is_highest_bidder || row.auction_bidder_id === userId || row.buyer_id === userId ? "guest" : row.auction_bid !== null ? "npc" : null,
    bidderName: null,
  };
}

const MARKET_RARITIES: BaseRarity[] = [
  "commune", "non_commune", "rare", "epique",
  "legendaire", "mythique", "duo", "transcendance",
];



export function indexMarketQuotes(quotes: Quote[]) {
  return new Map(quotes.map(q => [q.card_id + ":" + q.form, q.current_price]));
}

export function indexMarketOwnership(copies: readonly { card_id: string; transcended?: boolean; customTranscendance?: boolean }[], catalog: ReadonlyMap<string, Card>) {
  const counts = new Map<string, number>();
  for (const copy of copies) {
    const card = catalog.get(copy.card_id);
    if (!card) continue;
    const key = marketQuoteKey(card, copy.transcended, copy.customTranscendance);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function isVisibleMarketSale(online: boolean, status?: string) {
  return !online || status === "active";
}

export function LocalMarket() {
  const { session, guest } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const queryClient = useQueryClient();
  const cards = useQuery(cardsQuery);
  const quotes = useQuery({ ...marketQuotesOptions, enabled: beta2, select: indexMarketQuotes });
  const overrides = useRarityOverrides();
  const userId = session?.user.id ?? "";
  const owned = useQuery({
    queryKey: beta2 ? ["collection", userId] : ["guest-collection"],
    queryFn: beta2 ? () => readBeta2Collection(userId) : getGuestCollection,
    enabled: !beta2 || !!userId,
  });
  const [localSnapshot, setSnapshot] = useState<MarketSnapshot | null>(null);
  const [localError, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTabValue] = useState<"fixed" | "auction" | "my-sales" | "my-auctions">(() =>
    typeof window !== "undefined" ? marketTabFromHash(window.location.hash) : "fixed",
  );
  function setTab(value: typeof tab) { setPage(0); setTabValue(value); }
  const history = tab === "my-sales" || tab === "my-auctions";
  const market = useQuery({ queryKey: ["beta2-market", userId, history, page],
    queryFn: () => readBeta2Market(page, history), enabled: beta2 && !!userId,
    staleTime: beta2 ? 5000 : 0,
    refetchInterval: beta2 ? 10000 : false });
  const game = useQuery({ ...gameQuery(userId), enabled: beta2 && !!userId });
  const serverListings = useMemo(() => market.data?.map(row => viewListing(row, userId)), [market.data, userId]);
  const serverById = useMemo(() => new Map((market.data ?? []).map(row => [row.id, row])), [market.data]);
  const serverZen = game.data?.coins;
  const snapshot = useMemo(() => beta2 ? (serverListings && serverZen !== undefined ? {
    listings: serverListings, zen: serverZen,
  } : null) : localSnapshot, [serverListings, serverZen, localSnapshot]);
  const error = beta2 ? (market.isError || game.isError || owned.isError || cards.isError ? "Marché serveur indisponible." : null) : localError;
  const [dialogOpen, setDialogOpen] = useState(false);
  async function runOnline(item: MarketListing, action: "buy" | "bid" | "buyout" | "cancel", amount?: number) {
    if (!beta2 || !userId || lock.current || error) return;
    const row = market.data?.find(row => row.id === item.id && row.status === "active");
    if (!row) return;
    lock.current = true; setBusy(true);
    try {
      const current = await getBeta2Client().auth.getSession();
      if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
      if (action === "buy") await buyBeta2Listing(row);
      else if (action === "cancel") await cancelBeta2Listing(row);
      else if (action === "buyout") await buyoutBeta2Auction(userId, row);
      else if (amount !== undefined) await bidBeta2Listing(userId, row.id, amount);
      else throw new Error("Montant manquant");
      toast.success("Transaction confirmée.");
      setBids(previous => { const next = {...previous}; delete next[item.id]; return next; });
    } catch { toast.error("Transaction non confirmée. Vérifie tes données."); }
    finally {
      try { await Promise.all(["collection", "game", "profile", "beta2-market", "beta2-recycle-quote", "beta2-notifications", "beta2-albums", "beta2-missions"].map(key => queryClient.invalidateQueries({queryKey:[key]}))); }
      finally { lock.current = false; setBusy(false); }
    }
  }
  const [rarityFilter, setRarityFilter] =
    useState<BaseRarity | "all">("all");
  const [ownershipFilter, setOwnershipFilter] = useState<"all" | "owned" | "missing">("all");
  const [search, setSearch] = useState("");
  const [bids, setBids] = useState<Record<string, string>>({});
  useEffect(() => {
    const applyHash = () => {
      setPage(0);
      setTabValue(marketTabFromHash(window.location.hash));
    };
    const onNotification = (event: Event) => {
      const target = (event as CustomEvent<unknown>).detail;
      if (target !== "/market" && target !== "/market#encheres" &&
          target !== "/market#mes-ventes" && target !== "/market#mes-encheres") return;
      setPage(0);
      setTabValue(marketTabFromHash(target.slice("/market".length)));
      setSearch("");
      setRarityFilter("all"); setOwnershipFilter("all");
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyHash);
    window.addEventListener(NOTIFICATION_NAVIGATION_EVENT, onNotification);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyHash);
      window.removeEventListener(NOTIFICATION_NAVIGATION_EVENT, onNotification);
    };
  }, []);
   const catalog = useMemo<Card[]>(
    () => beta2 ? cards.data ?? [] : [...(cards.data ?? (cards.isError ? DEMON_SLAYER_MYTHIC_CARDS.map((card) => normalizeCatalogCard(card, overrides)) : [])), ...CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard)],
    [cards.data, cards.isError, overrides],
  );
  const byId = useMemo(() => new Map<string, Card>(catalog.map((card) => [card.id, card])), [catalog]);

  const ownership = useMemo(() => owned.isSuccess && !owned.isError ? indexMarketOwnership(owned.data, byId) : undefined, [owned.data, owned.isSuccess, owned.isError, byId]);

  const refresh = useCallback(() => {
    if (beta2) return;
    try {
      setSnapshot(getGuestMarket());
      setError(null);
    } catch (reason) {
      setSnapshot(null);
      setError(reason instanceof Error ? reason.message : "Marché local indisponible.");
    }
  }, []);

  useEffect(() => {
    if (beta2) return;
    refresh();
    if (!cards.data?.length && !cards.isError) return;
    try {
      if (getGuestState().market === undefined) initializeGuestMarket(cards.data ?? DEMON_SLAYER_MYTHIC_CARDS);
      ensureGuestAuctions(catalog);
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Marché local indisponible.");
    }
  }, [cards.data, cards.isError, catalog, refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const onUpdate = () => {
      if (beta2) return;
      refresh();
      void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
    };
    window.addEventListener("zenkai:guest-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    const unsubscribeRarity = beta2 ? () => {} : subscribeUserRarityOverrides(refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("zenkai:guest-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
      unsubscribeRarity();
    };
  }, [queryClient, refresh]);

  useEffect(() => {
    if (beta2) return;
    const due = snapshot?.listings.some(
      (item) =>
        (item.endAt !== null && now >= item.endAt) ||
        (item.rivalAt !== null && now >= item.rivalAt) ||
        (item.rarity === "transcendance" &&
          (item.seller === "npc" ||
            item.premiumReferencePrice === undefined)) ||
        (item.seller === "guest" && item.npcAt !== null && now >= item.npcAt),
    );
    if (!due || error) return;
    try {
      const messages = settleGuestMarketWithQuotes(queryClient, now);
      if (messages === null) return;
      messages.forEach((message) =>
        message.includes(" a surenchéri sur ") ? notifyGameInfo(notificationsScope, "marche", message) : notifyGameSuccess(notificationsScope, "marche", message),
      );
      if (catalog.length) ensureGuestAuctions(catalog, now);
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Clôture du marché impossible.");
    }
  }, [snapshot, now, error, refresh, catalog, notificationsScope, queryClient]);

  useEffect(() => {
    if (beta2 || !snapshot || error || !catalog.length ||
        snapshot.listings.filter((item) => item.kind === "auction" && item.seller === "npc").length >= 6) return;
    try { ensureGuestAuctions(catalog); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Renouvellement des enchères impossible."); }
  }, [snapshot, error, catalog]);

  function run(action: () => void) {
    if (beta2) return;
    try {
      action();
      refresh();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Transaction locale impossible.");
      refresh();
    }
  }

  function placeBid(item: MarketListing, amount: number) {
    if (beta2) { void runOnline(item, "bid", amount); return; }
    run(() => {
      const result = bidOnGuestListing(item.id, amount);
      setBids((previous) => {
        const next = { ...previous };
        delete next[item.id];
        return next;
      });
      toast.success(result.purchased
        ? `Achat immédiat : ${item.cardName} ajoutée à ta collection !`
        : "Enchère placée : Zen réservés.");
    });
  }

  const mySalesCount = snapshot?.listings.filter((item) => item.seller === "guest" && item.kind === "fixed").length ?? 0;
  const myAuctionsCount = snapshot?.listings.filter((item) => item.kind === "auction" && (item.seller === "guest" || item.bidder === "guest")).length ?? 0;
  const matchesTab = (item: MarketListing) => {
    if (tab === "my-sales") return item.seller === "guest" && item.kind === "fixed" && isVisibleMarketSale(beta2, serverById.get(item.id)?.status);
    if (tab === "my-auctions") return item.kind === "auction" && (item.seller === "guest" || item.bidder === "guest");
    return item.kind === tab;
  };

  const searchTerm = searchKey(search);
  const matchesSearch = useMemo(() => createCatalogueSearch(
    searchTerm, Array.from(byId.values(), card => card.series ?? "")
  ), [searchTerm, byId]);
  const tabListings = useMemo(() => (snapshot?.listings ?? [])
    .filter(matchesTab), [snapshot?.listings, tab, serverById]);

  const filteredListings = useMemo(() => tabListings.map(item => {
    const card = byId.get(item.cardId);
    const rarity = item.copy?.transcended ||
      item.copy?.customTranscendance ||
      item.rarity === "transcendance"
      ? "transcendance" as const
      : card?.rarity ?? item.rarity;

    const serverRow = serverById.get(item.id);
    const key = serverRow ? serverRow.card_id + ":" + serverRow.card_form : card ? marketQuoteKey(card, item.copy?.transcended, item.copy?.customTranscendance) : undefined;
    const ownedCount = ownership && key && card ? ownership.get(key) ?? 0 : undefined;
    return { item, card, rarity, ownedCount };
  }).filter(({ item, card, rarity, ownedCount }) =>
    (ownershipFilter === "all" || (ownedCount !== undefined && (ownershipFilter === "owned" ? ownedCount > 0 : ownedCount === 0))) &&
    (rarityFilter === "all" || rarity === rarityFilter) &&
    matchesSearch(card?.series ?? "", item.cardName, card?.name ?? "", card?.title ?? "")
  ), [tabListings, byId, rarityFilter, matchesSearch, serverById, ownership, ownershipFilter]);

  return (
    <section className="mt-8 border-t border-border pt-7 max-sm:mt-4 max-sm:pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3 max-sm:gap-2 max-sm:[&>button]:min-h-11 max-sm:[&>button]:w-full">
        <div>
          <h2 className="text-xl font-bold">{beta2 ? "Marché Zenkai" : "Marché local"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {beta2 ? "Échanges et ventes entre joueurs, synchronisés avec ton compte." : "Simulation locale sur cet appareil : vendeurs, acheteurs et rivaux fictifs. La collection et les Zen locaux sont distincts du compte connecté."}
          </p>
        </div>
        <Button
          variant="hero"
          disabled={busy || !snapshot || !!error || owned.isError}
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="size-4" /> {tab === "auction" ? "Créer une enchère" : "Mettre une carte en vente"}
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {beta2 ? "Les Zen des enchères sont réservés et la clôture est automatique côté serveur." : "Les offres sont débitées et réservées jusqu’à la clôture ; un rival fictif peut surenchérir. Une vente fictive peut intervenir après 30 secondes. Les enchères sont réglées pendant que le site est ouvert, ou à sa prochaine ouverture. Évite les transactions dans plusieurs onglets simultanément."}
      </p>
      <p className="mt-3 flex items-center gap-1 text-sm font-bold text-primary">
        <Gem className="size-4" /> {snapshot?.zen ?? "…"} {beta2 ? "Zen disponibles" : "Zen locaux disponibles"}
      </p>
      {error && (
        <div role="alert" className="mt-3 text-sm text-destructive">
          {error}{" "}
          <Button variant="link" onClick={() => beta2 ? (void market.refetch(), void game.refetch(), void owned.refetch(), void cards.refetch()) : refresh()}>
            Réessayer
          </Button>
        </div>
      )}
      {cards.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {beta2 ? "Catalogue serveur indisponible." : "Catalogue distant indisponible : seules les cartes intégrées restent disponibles."}{" "}
          <Button variant="link" onClick={() => cards.refetch()}>
            Réessayer
          </Button>
        </p>
      )}
      {owned.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {beta2 ? "Collection serveur indisponible." : "Collection locale indisponible."}
        </p>
      )}

      <div role="group" aria-label="Type de marché" className="mt-5 flex flex-wrap gap-2 max-sm:mt-3 max-sm:grid max-sm:grid-cols-2 max-sm:[&>button]:h-auto max-sm:[&>button]:min-h-11 max-sm:[&>button]:min-w-0 max-sm:[&>button]:whitespace-normal max-sm:[&>button]:px-2 max-sm:[&>button]:text-xs">
        <Button
          variant={tab === "fixed" ? "hero" : "glass"}
          aria-pressed={tab === "fixed"}
          onClick={() => setTab("fixed")}
        >
          <ShoppingBag className="size-4" /> Achat immédiat
        </Button>
        <Button
          variant={tab === "auction" ? "hero" : "glass"}
          aria-pressed={tab === "auction"}
          onClick={() => setTab("auction")}
        >
          <Gavel className="size-4" /> Enchères
        </Button>
        <Button
          variant={tab === "my-sales" ? "hero" : "glass"}
          aria-pressed={tab === "my-sales"}
          onClick={() => setTab("my-sales")}
        >
          <ShoppingBag className="size-4" /> Mes ventes{!beta2 && ` (${mySalesCount})`}
        </Button>
        <Button
          variant={tab === "my-auctions" ? "hero" : "glass"}
          aria-pressed={tab === "my-auctions"}
          onClick={() => setTab("my-auctions")}
        >
          <Gavel className="size-4" /> Mes enchères{!beta2 && ` (${myAuctionsCount})`}
        </Button>
      </div>
      <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-surface p-3">
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Rechercher une carte sur le marché"
            placeholder="Rechercher un personnage ou un anime..."
            className="min-h-11 pl-9 text-base"
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <div
          role="group"
          aria-label="Filtrer le marché par rareté"
          className="flex flex-wrap gap-2"
        >
          <Button
            type="button"
            size="sm"
            variant={rarityFilter === "all" ? "hero" : "glass"}
            aria-pressed={rarityFilter === "all"}
            className="min-h-10"
            onClick={() => setRarityFilter("all")}
          >
            Toutes
          </Button>

          {MARKET_RARITIES.map(rarity => (
            <Button
              key={rarity}
              type="button"
              size="sm"
              variant={rarityFilter === rarity ? "hero" : "glass"}
              aria-pressed={rarityFilter === rarity}
              className="min-h-10 gap-1.5"
              onClick={() => setRarityFilter(rarity)}
            >
              <span
                aria-hidden
                className={`size-2 shrink-0 rounded-full ${RARITY[rarity].bg}`}
              />
              <span className={RARITY[rarity].text}>
                {RARITY[rarity].label}
              </span>
            </Button>
          ))}
        </div>

        <div role="group" aria-label="Filtrer le marche par possession" className="flex flex-wrap gap-2">
          {(["all", "owned", "missing"] as const).map(value => (
            <Button key={value} type="button" size="sm" className="min-h-10" variant={ownershipFilter === value ? "hero" : "glass"} aria-pressed={ownershipFilter === value} disabled={value !== "all" && !ownership} onClick={() => setOwnershipFilter(value)}>
              {value === "all" ? "Toutes les cartes" : value === "owned" ? "Possédées" : "Non possédées"}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {snapshot && (
            <p aria-live="polite" className="text-xs text-muted-foreground">
              {filteredListings.length} / {tabListings.length} annonces
            </p>
          )}
          {(search || rarityFilter !== "all" || ownershipFilter !== "all") && (
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => {
                setSearch("");
                setRarityFilter("all"); setOwnershipFilter("all");
              }}
            >
              Réinitialiser les filtres
            </Button>
          )}
        </div>
      </div>

      {!beta2 && tab === "fixed" && snapshot && !snapshot.listings.some((item) => item.seller === "npc" && item.kind === "fixed") && (
        <Button
          className="mt-4"
          variant="glass"
          disabled={!cards.data?.length}
          onClick={() =>
            run(() => {
              restockGuestMarket(cards.data ?? []);
              toast.success("Offres fictives renouvelées.");
            })
          }
        >
          Renouveler les offres fictives
        </Button>
      )}
      {snapshot && filteredListings.length === 0 && (
        <p className="mt-5 text-sm text-muted-foreground">
          {tabListings.length === 0
            ? "Aucune annonce dans cet onglet."
            : "Aucune annonce ne correspond à ces filtres."}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 max-sm:mt-3 max-sm:gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {filteredListings.map(({ item, card, rarity, ownedCount }) => {
            const serverRow = serverById.get(item.id);
            const estimatedPrice = beta2 ? (serverRow ? quotes.data?.get(serverRow.card_id + ":" + serverRow.card_form) : undefined) : card ? getCardMarketPrice({ ...card, rarity }) : undefined;
            const canRaise = item.bid === null ||
              Number.isSafeInteger(item.bid + Math.max(50, Math.ceil(item.bid * 0.1)));
            const minimum = item.kind === "auction" && canRaise ? minimumAuctionBid(item) : item.price;
            const status = beta2 ? serverById.get(item.id)?.status : "active";
            const expired = item.endAt !== null && now >= item.endAt;
            const countdown = item.endAt === null ? null : auctionCountdown(item.endAt, now);
            return (
              <article
                key={item.id}
                className="flex min-w-0 flex-col rounded-xl border border-amber-400/25 bg-gradient-to-b from-violet-950/50 to-surface p-2 sm:p-3"
              >
                {card && (item.kind === "auction" || item.rarity === "transcendance" || item.rarity === "duo") ? (
                  <MarketAnimeCard card={card} transcended={item.copy?.transcended} customTranscendance={item.rarity === "transcendance" && !item.copy?.transcended} compact />
                ) : card?.image_url && (
                  <img loading="lazy" decoding="async"
                    src={card.image_url}
                    alt=""
                    className="aspect-[2.5/3.5] w-full rounded-lg object-cover"
                  />
                )}
                <p className="mt-2 break-words text-sm font-bold max-sm:text-xs">{item.cardName}</p>
                <p className={`text-xs font-semibold ${RARITY[rarity].text}`}>
                  {RARITY[rarity].label}
                </p>
                <p className={"mt-1 text-xs font-semibold " + (ownedCount === undefined ? "text-muted-foreground" : ownedCount > 0 ? "text-emerald-400" : "text-red-400")}>
                  {ownedCount === undefined ? "Possession non vérifiée" : ownedCount > 0 ? `Possédée · ${ownedCount} exemplaire${ownedCount > 1 ? "s" : ""}` : "Non possédée"}
                </p>
                {card && <>
                  {getCardPopularityFactor(card) >= 1.4 && <span className="mt-1 self-start rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-semibold text-amber-400">Populaire 🔥</span>}
                  <p className="mt-1 text-xs text-muted-foreground">Valeur estimée : {estimatedPrice === undefined ? "indisponible" : estimatedPrice.toLocaleString("fr-FR") + " Zen"}</p>
                </>}
                <p className="mt-1 break-words text-xs text-muted-foreground">{item.sellerName}</p>
                <p className="mt-2 text-sm font-bold text-primary">
                  {item.kind === "fixed" ? `${item.price} Zen` : `Départ : ${item.price} Zen`}
                </p>
                {beta2 && item.kind === "fixed" && status === "active" && countdown && <p className="mt-1 text-xs text-amber-400">Fin : {countdown.label}</p>}
                {item.kind === "auction" && item.endAt !== null && (
                  <>
                    <p className="mt-1 text-xs">Enchère actuelle : {item.bid === null ? "aucune" : `${item.bid} Zen`}</p>
                    <p className="mt-1 text-xs">{item.bidCount} offre{item.bidCount > 1 ? "s" : ""} · Meilleur enchérisseur :{" "}
                      <span className={item.bidder === "guest" ? "font-bold text-amber-300" : ""}>
                        {item.bidder === "guest" ? "Toi" : item.bidder === "npc" ? item.bidderName ?? (beta2 ? "Autre joueur" : "Rival fictif") : "aucun"}
                      </span>
                    </p>
                    <p className={`mt-1 text-xs ${countdown?.urgent ? "font-bold text-amber-400" : "text-muted-foreground"}`}>
                      {countdown?.label}
                    </p>
                    {(beta2 || item.seller === "guest") && item.buyoutPrice !== null && <p className="mt-1 text-xs text-amber-300">Achat immédiat : {item.buyoutPrice.toLocaleString("fr-FR")} Zen</p>}
                  </>
                )}
                <div className="mt-auto min-w-0 pt-3 max-sm:pt-2 max-sm:[&_button]:h-auto max-sm:[&_button]:min-h-11 max-sm:[&_button]:max-w-full max-sm:[&_button]:whitespace-normal max-sm:[&_button]:px-2 max-sm:[&_button]:text-xs max-sm:[&_input]:min-w-0 max-sm:[&_input]:text-base">
                  {beta2 && status !== "active" ? (
                    <p className="text-sm font-bold text-amber-300">{status === "sold" ? "Vendue" : "Annulée"}</p>
                  ) : beta2 && expired ? (
                    <p className="text-xs text-muted-foreground">Clôture automatique en cours</p>
                  ) : expired ? (
                    <Button variant="glass" size="sm" className="w-full" disabled={!!error} onClick={() => run(() => settleGuestMarketWithQuotes(queryClient)?.forEach((message) => notifyGameSuccess(notificationsScope, "marche", message)))}>
                      Clôturer / Réclamer
                    </Button>
                  ) : item.seller === "guest" ? (
                    <Button
                      variant="glass"
                      size="sm"
                      className="w-full"
                      disabled={busy || expired || !!error || item.bid !== null}
                      onClick={() =>
                        beta2 ? void runOnline(item, "cancel") : run(() => {
                          cancelGuestListing(item.id);
                          toast.success("Copie rendue à la collection.");
                        })
                      }
                    >
                      Annuler l'annonce
                    </Button>
                  ) : item.kind === "fixed" ? (
                    <Button
                      variant="hero"
                      size="sm"
                      className="w-full"
                      disabled={busy || !!error}
                      onClick={() =>
                        beta2 ? void runOnline(item, "buy") : run(() => {
                          buyGuestListing(item.id);
                          toast.success(`${item.cardName} ajoutée à ta collection.`);
                        })
                      }
                    >
                      Acheter
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      {!canRaise && <p role="alert" className="text-xs text-destructive">Montant maximal atteint : impossible de surenchérir.</p>}
                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <Button
                          variant="hero"
                          size="sm"
                          className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal"
                          disabled={busy || expired || !!error || !canRaise}
                          onClick={() => placeBid(item, minimum)}
                        >
                          Enchérir (+50 Zen / +10 %)
                        </Button>
                        {item.buyoutPrice !== null && <Button
                          variant="glass"
                          size="sm"
                          className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal border-amber-200 bg-amber-400 font-bold text-slate-950 hover:bg-amber-300 hover:text-slate-950"
                          disabled={busy || expired || !!error}
                          onClick={() => beta2 ? void runOnline(item, "buyout") : run(() => {
                            buyoutGuestAuction(item.id);
                            toast.success(`Achat immédiat : ${item.cardName} ajoutée à ta collection !`);
                          })}
                        >
                          Achat immédiat · {item.buyoutPrice.toLocaleString("fr-FR")} Zen
                        </Button>}
                      </div>
                      <label className="sr-only" htmlFor={`bid-${item.id}`}>
                        Enchère personnalisée pour {item.cardName}
                      </label>
                      <Input
                        id={`bid-${item.id}`}
                        type="number"
                        min={minimum}
                        step="1"
                        disabled={!canRaise}
                        value={bids[item.id] ?? String(minimum)}
                        onChange={(event) =>
                          setBids((previous) => ({ ...previous, [item.id]: event.target.value }))
                        }
                      />
                      <Button
                        variant="glass"
                        size="sm"
                        className="w-full"
                        disabled={busy || expired || !!error || !canRaise}
                        onClick={() => placeBid(item, Number(bids[item.id] ?? minimum))}
                      >
                        Enchérir ce montant
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
      </div>

      {beta2 && <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="glass" disabled={busy || page === 0} onClick={() => setPage(p => p - 1)}>Précédent</Button>
        <span className="text-xs">Page {page + 1} · filtres sur cette page</span>
        <Button variant="glass" disabled={busy || (market.data?.length ?? 0) < MARKET_PAGE_SIZE} onClick={() => setPage(p => p + 1)}>Suivant</Button>
      </div>}
          {dialogOpen && (
        <MarketSaleDialog
          cards={catalog}
          copies={owned.data ?? []}
          onlineUserId={beta2 ? userId : undefined}
          onOnlinePublished={listing => { setTab(listing.kind); setRarityFilter("all"); setOwnershipFilter("all"); setSearch(""); toast.success(`${listing.cardName} mise en vente sur le marché.`); }}
          initialKind={tab === "auction" || tab === "my-auctions" ? "auction" : "fixed"}
          onClose={() => setDialogOpen(false)}
          onPublished={(listing) => {
            setTab(listing.kind);
            setRarityFilter("all"); setOwnershipFilter("all");
            setSearch("");
            toast.success(`${listing.cardName} mise en vente${beta2 ? " sur le marché" : " dans le marché fictif"}.`);
          }}
        />
      )}
    </section>
  );
}
