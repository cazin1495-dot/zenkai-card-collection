import { playZenkaiSound, setOpeningAudio, resetOpeningAudio } from "@/lib/sfx";
import { openingAvailability, openingDisabled, matchesPendingOpening, openingFailureMessage } from "@/lib/booster-opening-availability";
import { onlineBoosterSeconds } from "@/lib/booster-stock.beta2";
import { useBeta2Missions } from "@/hooks/use-beta2-missions";
import { readBeta2Collection, refreshBeta2CollectionAfterOpening } from "@/lib/player-data.beta2";
import {
  executeBeta2Opening,
  acknowledgeBeta2Opening,
  readPendingBeta2Opening,
  type SealOpeningSummary,
} from "@/lib/opening.beta2";
import { drawMythicSeal } from "@/lib/mythic-seal";
import { redeemMythicSeal } from "@/lib/guest-collection";
import { isGuaranteedBooster } from "@/lib/reward-boosters";
import type { OpeningXpBreakdown } from "@/lib/xp-rewards";
import { RewardBoosters } from "@/components/RewardBoosters";
import { OpeningXpSummary, SealXpSummary, type OpeningXpResult } from "@/components/OpeningXpSummary";

import { DIVINE_TRANSCEND_RATES, type DivineBooster } from "@/lib/divine-boosters";
import type { RewardBooster } from "@/lib/level-rewards";
import { isTranscendanceCatalogCard as heroIsTranscendence } from "@/lib/cards";
import { previewPopularity, hasReferencePopularity, heroCategoryRank } from "@/lib/featured-popularity";
import { DuoFrame } from "@/components/DuoFrame";
import { preloadImages } from "@/lib/preload-images";
import { duoCarouselImage } from "@/lib/duo-carousel-images";
import { resolveCardIllustration } from "@/components/AnimeCard";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { getPlus, getSubscriptionTier, PLUS_UPDATED } from "@/lib/subscription";
import { getSubscriptionStockCap, FREE_STOCK_CAP } from "@/lib/subscription-tiers";
import { syncGuestBoosterCapacity } from "@/lib/guest-collection";
import { getGuestBoosterStock, getGuestPity } from "@/lib/guest-collection";

import { addGuestCollectionCards } from "@/lib/guest-collection";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Clock, Gem, Package, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BoosterPack, PACK_TEAR_DURATION_MS } from "@/components/BoosterPack";
import { BoosterArtwork } from "@/components/BoosterArtwork";
import { BoosterPreviewDialog } from "@/components/BoosterPreviewDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CardReveal, NewCardBadge } from "@/components/CardReveal";
import { GhostPackOpening } from "@/components/GhostPackOpening";
import { MangaAwakeningCinema, MangaAwakeningTheme } from "@/components/MangaAwakeningMedia";
import { planMangaAwakening, type MangaAwakeningPresentation } from "@/lib/manga-awakening-presentation";
import { MangaCardView } from "@/components/MangaCards";
import { mangaCatalogueKey, readMangaCatalogue, mangaPackRate, mangaEveilPackRate, MANGA_XP, type MangaCatalogue, type MangaIssue } from "@/lib/manga.beta2";
import { mangaPreviewEnabled } from "@/lib/manga-preview";
import { SecretSealOpening, SECRET_SEAL_THEME } from "@/components/SecretSealOpening";
import { ZoomableCollectionCard } from "@/components/CardZoom";
import { gameQuery } from "@/lib/game";
import { useAuth } from "@/hooks/use-auth";
import { useRarityOverrides } from "@/hooks/use-rarity-overrides";
import { cardsQuery, pityQuery, profileQuery } from "@/lib/queries";
import { createLocalGuestDraw } from "@/lib/guest";
import { getPackDropRate } from "@/lib/pack-drop-rates";
import { getGuestState, updateGuestState } from "@/lib/guest-collection";
import { availableQuestCount, getDailyLogin, getQuestState } from "@/lib/quests";
import { getGuestBalance, getGuestCollection } from "@/lib/guest-collection";
import { markNewBoosterCards, sortBoosterCardsByRarity } from "@/lib/booster-order";
import {
  bestRarity,
  CARDS_PER_BOOSTER,
  formatCountdown,
  normalizeCatalogCard,
  OPEN_COUNTS,
  PACK_ARTWORK_BY_PACK,
  getPackCardBack,
  PACKS,
  RARITY,
  rarityRank,
  PITY_LIMIT,
  ZENKAI_BOOSTER_COST,
  type Card,
  type PackId,
  type PulledCard,
  type Rarity,
} from "@/lib/cards";
import { inPack as heroCardInPack } from "@/lib/cards";
import { isDrawableCard } from "@/lib/drawable-cards";
import { cn } from "@/lib/utils";
import { bestOpeningBeam } from "@/lib/pack-opening";



type Phase = "idle" | "opening" | "tearing" | "reveal" | "ghost" | "summary" | "awakening-cinema" | "awakening-final";
type Awake = Record<string, "transcended" | "failed">;
type PackFilter = "free" | "zen" | "all";

export function BoostersPage() {
  const beta2 = import.meta.env.MODE === "beta2";
  const openingLock = useRef(false);
  const [serverOpening, setServerOpening] = useState(false);
  const {
    data: cards = [],
    isError: catalogueError,
    isPlaceholderData: cataloguePlaceholder,
    refetch: refetchCatalogue,
  } = useQuery(cardsQuery);
  if (import.meta.env.DEV && typeof window !== "undefined") {
  Object.assign(window, { zenkaiCatalogue: cards });
}
  const { session, ready, guest } = useAuth();
  const userId = session?.user.id;
  const [pendingOpening,setPendingOpening]=useState<ReturnType<typeof readPendingBeta2Opening>>(null);
  useEffect(()=>{
    if(!beta2||!userId){setPendingOpening(null);return;}
    try{setPendingOpening(readPendingBeta2Opening(userId));}catch{setPendingOpening(null);}
  },[beta2,userId]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useQuery({ ...profileQuery(userId ?? ""), enabled: !!userId });
  const game = useQuery({
    ...gameQuery(userId ?? ""),
    enabled: !!userId,
  });
  const pity = useQuery({ ...pityQuery(userId ?? ""), enabled: !!userId });
  const [localPity, setLocalPity] = useState(0);

    useEffect(() => {
    try {
      if (beta2) {
        setLocalPity(pity.isError ? 0 : Number(pity.data ?? 0));
        return;
      }

      const account = userId || "guest";
      const saved = getGuestPity(account);

      if (saved !== undefined) {
        setLocalPity(saved);
        return;
      }

      if (userId && pity.data === undefined) {
        setLocalPity(0);
        return;
      }

      const value = userId ? Number(pity.data ?? 0) : 0;

      const initial = Number.isFinite(value)
        ? Math.max(0, Math.min(PITY_LIMIT, Math.floor(value)))
        : 0;

      setLocalPity(initial);

      if (!userId || !pity.isError) {
        updateGuestState((state) => ({
          state: {
            ...state,
            pityByAccount: {
              ...state.pityByAccount,
              [account]: initial,
            },
          },
          result: undefined,
        }));
      }
    } catch {
      setLocalPity(0);
    }
    }, [userId, pity.data, pity.isError]);

  const [phase, setPhase] = useState<Phase>("idle");
  useEffect(() => {
    setOpeningAudio(phase === "opening" || phase === "tearing" || phase === "reveal" || phase === "ghost" || phase === "awakening-cinema" || phase === "awakening-final");
  }, [phase]);
  useEffect(() => () => resetOpeningAudio(), [userId]);
  const currentUserId = useRef(userId);
  currentUserId.current = userId;
  const [secretSealReceipt, setSecretSealReceipt] = useState<{ userId: string; requestId: string } | null>(null);
  const secretThemeRef = useRef<HTMLAudioElement>(null);
  const secretStock = Number((game.data?.reward_packs as Record<string, unknown> | undefined)?.["sceau_secret"] ?? 0);
  // Keep the SAME preloaded media element through the receipt, cards and recap.
  const preloadSecretTheme = beta2 && !!userId && (secretStock > 0 || pendingOpening?.reward === "sceau_secret" || secretSealReceipt?.userId === userId);
  const [sealSummary, setSealSummary] =
    useState<SealOpeningSummary | null>(null);
  const [openingTranscendRate, setOpeningTranscendRate] = useState<number | undefined>();
  const [openingRateNote, setOpeningRateNote] = useState("TAUX STANDARD");
  const [pack, setPack] = useState<PackId>("shonen");
  const [openingPack, setOpeningPack] = useState<PackId>("shonen");
  const [heroPack, setHeroPack] = useState<PackId>("shonen");
  const [heroRestart, setHeroRestart] = useState(0);
  const [packFilter, setPackFilter] = useState<PackFilter>("free");
  const [isPackPreviewOpen, setIsPackPreviewOpen] = useState(false);
  const canReadManga = beta2 && mangaPreviewEnabled && ready && !!userId;
  const mangaPreview = useQuery({ queryKey: mangaCatalogueKey(userId ?? ""), queryFn: () => readMangaCatalogue(userId ?? ""), enabled: canReadManga && (phase === "idle" || isPackPreviewOpen), staleTime: 0, retry: false });
  const mangaData = canReadManga && !mangaPreview.isError && !mangaPreview.isPlaceholderData ? mangaPreview.data : undefined;
  const { refetch: refetchMangaPreview } = mangaPreview;
  useEffect(() => {
    if (canReadManga && isPackPreviewOpen) void refetchMangaPreview({ cancelRefetch: false });
  }, [canReadManga, isPackPreviewOpen, refetchMangaPreview]);
  const [isPackChoiceOpen, setIsPackChoiceOpen] = useState(false);
  const [showAllPacks, setShowAllPacks] = useState(false);
  const [pulled, setPulled] = useState<PulledCard[]>([]);
  const [ghostOpening, setGhostOpening] = useState<{
    userId: string;
    requestId: string;
    cards: PulledCard[];
  } | null>(null);
  const [mangaOpening, setMangaOpening] = useState<{
    userId: string;
    requestId: string;
    cards: MangaIssue[];
    awakening?: MangaAwakeningPresentation | null;
  } | null>(null);
  const awakening = mangaOpening?.userId === userId ? mangaOpening?.awakening : null;
  useEffect(() => {
    if (mangaOpening && mangaOpening.userId !== userId) {
      setMangaOpening(null);
      setPulled([]);
      setGhostOpening(null);
      setPhase("idle");
    }
  }, [mangaOpening, userId]);
  const [xpResult, setXpResult] = useState<OpeningXpResult | null>(null);
  useEffect(() => {
    if (ghostOpening && ghostOpening.userId !== userId) {
      setGhostOpening(null);
      setPulled([]);
      setPhase("idle");
    }
  }, [ghostOpening, userId]);

  useEffect(() => {
    if (secretSealReceipt && secretSealReceipt.userId !== userId) {
      setSecretSealReceipt(null);
      setSealSummary(null);
      setPulled([]);
      setPhase("idle");
    }
  }, [secretSealReceipt, userId]);

  const [opened, setOpened] = useState(1);
  const [lastOpening, setLastOpening] = useState<{ count: number; category: string; useBonus: boolean } | null>(null);
  const [awake, setAwake] = useState<Awake>({});
  const [returningToBoosters, setReturningToBoosters] = useState(false);
  const [quantity, setQuantity] = useState<(typeof OPEN_COUNTS)[number]>(1);
  const [guestZen, setLocalZen] = useState<number | null>(null);
  const [guestZenError, setLocalZenError] = useState(false);
  const localZen = beta2
    ? (game.isError ? null : game.data?.coins ?? null)
    : guestZen;

  const localZenError = beta2 ? game.isError : guestZenError;

  useEffect(() => {
    if (!beta2 || !isPackPreviewOpen) return;

    const cached = queryClient.getQueryData<Card[]>(
      cardsQuery.queryKey
    );

    const complete = !!cached?.length &&
      cached.every(card => card.beta2Draw !== undefined);

    void queryClient.fetchQuery({
      ...cardsQuery,
      staleTime: complete ? 900_000 : 0,
    }).catch(() => {
      // L'erreur reste disponible dans la requete du catalogue.
    });
  }, [beta2, isPackPreviewOpen, queryClient]);

  const tearRequested = useRef(false);
  const finishOpeningWait = useRef<(() => void) | null>(null);
  const localPreviewCollection = useQuery({
    queryKey: ["guest-collection"],
    queryFn: getGuestCollection,
    enabled: !beta2 && ready && isPackPreviewOpen,
    staleTime: 0,
    retry: false,
  });
  const onlinePreviewCollection = useQuery({
    queryKey: ["collection", userId ?? ""],
    queryFn: () => readBeta2Collection(userId ?? ""),
    enabled: beta2 && !!userId && ready && isPackPreviewOpen,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: false,
  });

  const guestCollection = beta2
    ? onlinePreviewCollection
    : localPreviewCollection;

  const ownedCardIds = useMemo(
    () => ready && !guestCollection.isError &&
      !guestCollection.isPlaceholderData && guestCollection.data
      ? new Set(guestCollection.data.map(row => row.card_id))
      : null,
    [
      ready,
      guestCollection.isError,
      guestCollection.isPlaceholderData,
      guestCollection.data,
    ]
  );
  const rarityOverrides = useRarityOverrides();
  const displayedPulled = useMemo(
    () => beta2 ? pulled : pulled.map((item) => ({
      ...item, card: normalizeCatalogCard(item.card, rarityOverrides)
    })),
    [pulled, rarityOverrides],
  );
  const normalPulled = useMemo(
    () => ghostOpening ? displayedPulled.slice(0, -ghostOpening.cards.length) : displayedPulled,
    [displayedPulled, ghostOpening],
  );
  const tearBeam = useMemo(
    () => bestOpeningBeam(normalPulled.map((p) => (p.transcended || p.customTranscendance ? "transcendance" : p.card.rarity)), openingPack),
    [normalPulled, openingPack],
  );

  useEffect(() => {
    if (beta2 || !isPackPreviewOpen || !ready) return;
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: ["guest-collection"] }); };
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [isPackPreviewOpen, ready, queryClient]);

  useEffect(() => {
    if (beta2) return;

    function refreshLocalZen() {
      try {
        setLocalZen(getGuestBalance());
        setLocalZenError(false);
      } catch {
        setLocalZen(null);
        setLocalZenError(true);
      }
    }
    refreshLocalZen();
    window.addEventListener("zenkai:guest-updated", refreshLocalZen);
    window.addEventListener("zenkai:zen-updated", refreshLocalZen);
    window.addEventListener("storage", refreshLocalZen);
    return () => {
      window.removeEventListener("zenkai:guest-updated", refreshLocalZen);
      window.removeEventListener("zenkai:zen-updated", refreshLocalZen);
      window.removeEventListener("storage", refreshLocalZen);
    };
  }, []);

  const busy = serverOpening ||
    phase === "opening" ||
    phase === "tearing" ||
    phase === "reveal" ||
    phase === "ghost" ||
    phase === "awakening-cinema" || phase === "awakening-final" ||
    returningToBoosters;
  const featuredCardsForPack = useMemo(() => {
    const normalized = cards.map(
      (c) => normalizeCatalogCard(c, rarityOverrides)
    );
    return (heroPack: PackId) => normalized
      .filter((c) => {
        // Respecter les restrictions du moteur de tirage.
        if (!isDrawableCard(c)) return false;
        if (!heroCardInPack(c, heroPack)) return false;

        if (!c.image_url?.trim()) return false;
        if (heroIsTranscendence(c)) return false;
        if (
          (heroPack === "shonen" || heroPack === "zenkai")
          && c.rarity !== "mythique"
        ) return false;
        if (heroPack === "duo") return c.rarity === "duo";
        if (c.rarity === "duo") return false;
        if (heroPack === "zenkai" || heroPack === "shonen") return true;
        if (heroPack === "antagoniste" || heroPack === "protagoniste") {
          return heroCardInPack(c, heroPack);
        }
        const category = (c.category ?? "")
          .trim().toLowerCase().replace(/[\s_-]+/g, "");
        return category === heroPack;
      })
      .sort((a, b) =>
        heroCategoryRank(a, heroPack) - heroCategoryRank(b, heroPack)
        || Number(hasReferencePopularity(b))
        - Number(hasReferencePopularity(a))
        || previewPopularity(b) - previewPopularity(a)
        || a.id.localeCompare(b.id)
      )
      .slice(0, 3);
  }, [cards, rarityOverrides]);

  const featuredPopularCards = useMemo(
    () => featuredCardsForPack(heroPack),
    [featuredCardsForPack, heroPack]
  );

  const duoHeroCards = useMemo(
    () => featuredCardsForPack("duo"),
    [featuredCardsForPack]
  );

  useEffect(() => {
    preloadImages(
      duoHeroCards.map(card => duoCarouselImage(card.image_url)),
      "auto"
    );
  }, [duoHeroCards]);

  const nextHeroPack = PACKS[
    (PACKS.findIndex(p => p.id === heroPack) + 1) % PACKS.length
  ]?.id ?? "shonen";

  const nextHeroCards = useMemo(
    () => featuredCardsForPack(nextHeroPack),
    [featuredCardsForPack, nextHeroPack]
  );

  useEffect(() => {
    preloadImages(
      featuredPopularCards.map(card => card.rarity === "duo"
        ? duoCarouselImage(card.image_url)
        : card.image_url).filter((url): url is string => typeof url === "string" && url.length > 0),
      "high"
    );
    preloadImages(
      nextHeroCards.map(card => card.rarity === "duo"
        ? duoCarouselImage(card.image_url)
        : card.image_url).filter((url): url is string => typeof url === "string" && url.length > 0),
      "high"
    );
  }, [featuredPopularCards, nextHeroCards]);
  const onlineMissions = useBeta2Missions(userId ?? "", beta2 && !!userId);
  const dailyLogin = useMemo(() => { if(beta2){const day=onlineMissions.data?.login["day"];return {day:typeof day==="number"?day:1};}try { return getDailyLogin(); } catch { return { day: 1 }; } }, [onlineMissions.data]);
  const readyQuests = useMemo(() => { if(beta2)return onlineMissions.data?.ready??0;try { return availableQuestCount(getQuestState(userId ?? null)); } catch { return 0; } }, [userId, opened,onlineMissions.data]);

  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    setHeroPack(pack);
  }, [pack]);

  useEffect(() => {
    if (
      heroPaused ||
      phase !== "idle" ||
      returningToBoosters ||
      isPackPreviewOpen ||
      isPackChoiceOpen
    ) return;

    const timer = window.setTimeout(() => {
      setHeroPack((current) => {
        const index = PACKS.findIndex((p) => p.id === current);
        return PACKS[(index + 1) % PACKS.length]?.id ?? "shonen";
      });
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [
    heroPack,
    heroRestart,
    heroPaused,
    phase,
    returningToBoosters,
    isPackPreviewOpen,
    isPackChoiceOpen,
  ]);

  const packInfo = PACKS.find((p) => p.id === pack) ?? PACKS[0];
  if (!packInfo) return null;
  const openingPackInfo = PACKS.find(p => p.id === openingPack) ?? packInfo;
  const heroPackInfo = PACKS.find((p) => p.id === heroPack) ?? packInfo;
  const cardBack = getPackCardBack(pack);
  const openingCardBack = getPackCardBack(openingPack);

  useEffect(() => {
    preloadImages(
      [PACK_ARTWORK_BY_PACK[pack], cardBack],
      "high",
    );
  }, [pack, cardBack]);

  // Precharger la pochette Duo avant sa selection.
  useEffect(() => {
    preloadImages(
      [PACK_ARTWORK_BY_PACK.duo],
      "high",
    );
  }, []);


  useEffect(() => {
    if (phase !== "opening" && phase !== "tearing") return;

    preloadImages(
      displayedPulled.slice(0, 3).map(item =>
        resolveCardIllustration(
          item.card,
          item.transcended,
          item.customTranscendance,
        )
      ),
      "high",
    );
  }, [phase, displayedPulled]);

  const best = bestRarity(
    displayedPulled.map((p) =>
      awake[p.userCardId] === "transcended" || p.transcended || p.customTranscendance ? "transcendance" : p.card.rarity,
    ),
  );

  function requestTear() {
    tearRequested.current = true;
    finishOpeningWait.current?.();
  }

  async function revealAfterOpening(expectedUserId?: string) {
    if (!tearRequested.current) {
      await new Promise<void>((resolve) => {
        const finish = () => {
          window.clearTimeout(timer);
          finishOpeningWait.current = null;
          resolve();
        };
        const timer = window.setTimeout(finish, 100);
        finishOpeningWait.current = finish;
      });
    }
    if (expectedUserId && currentUserId.current !== expectedUserId) { setPulled([]); setPhase("idle"); return; }
    tearRequested.current = false;
    playZenkaiSound("pack");
    setPhase("tearing");
    await new Promise<void>((resolve) =>
      window.setTimeout(resolve, PACK_TEAR_DURATION_MS),
    );
    if (expectedUserId && currentUserId.current !== expectedUserId) { setPulled([]); setPhase("idle"); return; }
    setPhase((curr) => curr === "tearing" ? "reveal" : curr);
  }


   const openingPlus = useZenkaiPlus();
  const celestialOpening = !openingPlus.error
    && getSubscriptionTier(openingPlus.state) === "ultimate";

  const [MAX_BETA_BOOSTERS, setStockCapacity] = useState<number>(FREE_STOCK_CAP);
  const REGEN_SECONDS = 600;

  const [guestBoosters, setBetaBoosters] = useState<number>(() => {
    if (beta2) return 0;
    try {
      return getGuestBoosterStock(
        getSubscriptionStockCap(getSubscriptionTier(getPlus(userId ?? null, guest)))
      ).count;
    } catch {
      return 0;
    }
  });

  const betaBoosters = beta2
    ? (game.isError ? 0 : game.data?.boosters_stored ?? 0)
    : guestBoosters;

  const [nextBoosterSec, setNextBoosterSec] = useState<number>(0);

  useEffect(() => {
    if (beta2) return;

    const syncTimer = () => {
      try {
        const capacity = getSubscriptionStockCap(
          getSubscriptionTier(getPlus(userId ?? null, guest))
        );
        const stock = syncGuestBoosterCapacity(capacity);
        setStockCapacity(capacity);

        setBetaBoosters(stock.count);

        if (stock.count >= capacity) {
          setNextBoosterSec(0);
        } else {
          const elapsed = Math.max(
            0,
            Math.floor((Date.now() - stock.updatedAt) / 1000)
          );

          setNextBoosterSec(
            Math.max(1, REGEN_SECONDS - elapsed)
          );
        }
      } catch {
        setBetaBoosters(0);
        setNextBoosterSec(0);
      }
    };

    syncTimer();

    const id = window.setInterval(syncTimer, 1000);

    window.addEventListener("zenkai:guest-updated", syncTimer);
    window.addEventListener("storage", syncTimer);
    window.addEventListener(PLUS_UPDATED, syncTimer);

    return () => {
      window.clearInterval(id);
      window.removeEventListener("zenkai:guest-updated", syncTimer);
      window.removeEventListener("storage", syncTimer);
      window.removeEventListener(PLUS_UPDATED, syncTimer);
    };
  }, [userId, guest]);

  // ZENKAI - Ouverture immersive mobile
  useEffect(() => {
    if (
      window.innerWidth < 768 &&
      (phase === "reveal" || phase === "ghost" || phase === "summary" || phase === "awakening-final")
    ) {
      window.scrollTo(0, 0);
    }
  }, [phase]);

  // ZENKAI - Restauration du defilement
  const boosterSelectionScroll = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== "idle" || returningToBoosters) return;

    const saved = boosterSelectionScroll.current;
    if (saved === null) return;

    let secondFrame = 0;

    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        window.scrollTo({
          top: saved,
          behavior: "instant",
        });
        boosterSelectionScroll.current = null;
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [phase, returningToBoosters]);

  useEffect(() => {
    if (!beta2) return;

    const refresh = () => {
      if (!game.isError && game.data?.stockTiming) {
        setNextBoosterSec(onlineBoosterSeconds(game.data.stockTiming, Date.now()));
        return;
      }

      // Compatibility with older game_state payloads, before migration 058.
      const updated = Date.parse(game.data?.stock_updated_at ?? "");

      if (
        game.isError ||
        !game.data ||
        !Number.isFinite(updated) ||
        betaBoosters >= FREE_STOCK_CAP
      ) {
        setNextBoosterSec(0);
        return;
      }

      setNextBoosterSec(
        Math.max(0, REGEN_SECONDS -
          Math.max(0, Math.floor((Date.now() - updated) / 1000)))
      );
    };

    refresh();

    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, [beta2, game.data, game.isError, betaBoosters]);

  function beta2OpeningIssue(count: number, category: string, useBonus = false): string | null {
    return openingAvailability({ beta2, unavailable: game.isError || !game.data,
      free: betaBoosters, bonus: game.data?.bonus_boosters ?? 0, zen: localZen,
      rewards: (game.data?.reward_packs ?? {}) as Record<string, unknown>,
      price: boosterZenPrice(category), count, category, useBonus });
  }

  function beta2OpeningDisabled(count: number, category: string, useBonus = false): boolean {
    return openingDisabled(beta2, !!pendingOpening, beta2OpeningIssue(count, category, useBonus));
  }

  function renderReopenButton() {
    if (!lastOpening || sealSummary) return null;
    const { count, category, useBonus } = lastOpening;
    const price = boosterZenPrice(category) * count;
    const issue = beta2OpeningIssue(count, category, useBonus);
    return (
      <div className="mx-auto mb-3 w-full max-w-md text-center">
        <Button type="button" variant="hero" size="lg" className="h-auto min-h-12 w-full whitespace-normal rounded-full" disabled={!ready || busy || !!pendingOpening || beta2OpeningDisabled(count, category, useBonus)} onClick={() => void open(count, category, useBonus)}>
          Ouvrir à nouveau x{count}{price > 0 ? ` · ${price.toLocaleString("fr-FR")} Zen` : ""}
        </Button>
        {beta2 && price > 0 && !useBonus && (
          <p className="mt-1 flex items-center justify-center gap-1 text-xs text-muted-foreground sm:hidden">
            <Gem className="size-3 text-amber-400" aria-hidden />
            Solde restant : <span className="font-semibold text-amber-400">{localZenError ? "Indisponible" : localZen === null || game.isFetching ? "Actualisation..." : `${localZen.toLocaleString("fr-FR")} Zen`}</span>
          </p>
        )}
        {beta2 && issue && <p className="mt-2 text-xs text-muted-foreground" role="status">{issue}</p>}
      </div>
    );
  }

  async function open(count: number, category: string = pack, useBonus = false) {
    if (busy) return;

    if (import.meta.env.MODE === "beta2") {
      if (!session || !userId) {
        navigate({ to: "/auth" });
        return;
      }

      const reward = category.startsWith("local-reward:")
        ? category.slice("local-reward:".length)
        : category.startsWith("reward:") ? category.slice("reward:".length) : null;

      const seal = reward === "sceau_mythique" ||
        reward === "sceau_transcendance" ||
        reward === "sceau_duo" ||
        reward === "sceau_secret";

      const selectedPack = PACKS.find(
        item => item.id === (reward ? "shonen" : category)
      );

      if (!selectedPack || !cards.length) {
        toast.error("Catalogue ou booster indisponible.");
        return;
      }

      if (openingLock.current) return;
      try {
        const pending = readPendingBeta2Opening(userId);
        if (pending) {
          if (!matchesPendingOpening(pending, selectedPack.id, count, reward, useBonus)) {
            setPendingOpening(pending);
            toast.error("Reprends d'abord le tirage en attente, sans double débit.");
            return;
          }
        } else {
          const issue = beta2OpeningIssue(count, category, useBonus);
          if (issue) {
            toast.error(issue);
            void queryClient.invalidateQueries({ queryKey: gameQuery(userId).queryKey });
            return;
          }
        }
      } catch {
        toast.error("Impossible de lire le tirage en attente. Ne vide pas les données du navigateur.");
        return;
      }
      openingLock.current = true;
      setServerOpening(true);

      try {
        const result = await executeBeta2Opening(
          userId,
          selectedPack.id,
          count,
          reward,
          cards,
          useBonus
        );

        if (currentUserId.current !== userId) return;
        const mangaCards = result.mangaCards ?? [];
        if (mangaCards.length) void queryClient.invalidateQueries({ queryKey: mangaCatalogueKey(userId) });
        setSecretSealReceipt(reward === "sceau_secret" ? { userId, requestId: result.requestId } : null);

        // The server validates the eleven booster indices before exposing ghostCards.
        // Never mix the bonus cards into the normal rarity sort or the tear beam.
        const drawn = seal
          ? result.pulled
          : [
              ...sortBoosterCardsByRarity(result.pulled.slice(
                0, result.pulled.length - result.ghostCards.length,
              )),
              ...result.ghostCards,
            ];
        const awakeningPlan = planMangaAwakening(drawn.slice(0, drawn.length - result.ghostCards.length), mangaCards, result.mangaAwakeningEvents ?? []);
        setMangaOpening(mangaCards.length ? { userId, requestId: result.requestId, cards: mangaCards, awakening: awakeningPlan } : null);
        setGhostOpening(result.ghostCards.length ? {
          userId,
          requestId: result.requestId,
          cards: result.ghostCards,
        } : null);

        if (phase !== "summary") boosterSelectionScroll.current = window.scrollY;
        tearRequested.current = false;

        setXpResult(null);
        setSealSummary(result.sealSummary ?? null);
        setOpeningTranscendRate(
          reward === "sceau_transcendance"
            ? undefined
            : seal
              ? 0
              : getPackDropRate("transcendance", selectedPack.id)
        );
        setOpeningRateNote(
          reward === "sceau_transcendance"
            ? "SCEAU TRANSCENDANCE"
            : reward === "sceau_duo"
              ? "SCEAU DUO"
              : reward === "sceau_secret"
                ? "SCEAU SECRET"
              : seal
              ? "SCEAU MYTHIQUE"
              : "TIRAGE SERVEUR"
        );

        setPulled(awakeningPlan ? drawn : []);
        setAwake({});
        setLastOpening(seal ? null : { count, category, useBonus });
        setOpened(count);
        setOpeningPack(selectedPack.id);
        setOpeningAudio(true);
        setPhase(awakeningPlan ? "awakening-cinema" : seal ? "reveal" : "opening");

        if (!seal && !awakeningPlan) await new Promise(resolve => setTimeout(resolve, 600));
        if (currentUserId.current !== userId) { setPulled([]); setPhase("idle"); return; }

        setPulled(drawn);

        if (drawn.some(entry => entry.card.rarity === "secrete")) {
          void queryClient.invalidateQueries({ queryKey: cardsQuery.queryKey });
        }

        void refreshBeta2CollectionAfterOpening(
          queryClient, userId, result.pulled.map(entry => entry.userCardId),
          () => currentUserId.current === userId,
        ).catch(() => { /* Collection refresh must not interrupt a committed opening. */ });
        for (const key of ["beta2-missions", "beta2-albums", "beta2-recycle-quote", "beta2-notifications"]) {
          void queryClient.invalidateQueries({queryKey: [key, userId]});
        }

        void queryClient.invalidateQueries({
          queryKey: gameQuery(userId).queryKey,
        });

        void queryClient.invalidateQueries({
          queryKey: profileQuery(userId).queryKey,
        });

        void queryClient.invalidateQueries({
          queryKey: pityQuery(userId).queryKey,
        });

        window.scrollTo({ top: 0, behavior: "smooth" });

        if (!seal && !awakeningPlan) await revealAfterOpening(userId);

        // Keep special receipts recoverable until the complete reveal is finished.
        if (currentUserId.current === userId && !result.ghostCards.length && !mangaCards.length && reward !== "sceau_secret") {
          acknowledgeBeta2Opening(userId, result.requestId);
        }
      } catch (reason) {
        console.error("[Zenkai] Echec ouverture Beta2", reason);
        if (reward === "sceau_secret" && reason && typeof reason === "object" && "code" in reason && reason.code === "P0001" && "message" in reason && reason.message === "Toutes les cartes secretes disponibles sont deja possedees") {
          toast.error("Tu possèdes déjà toutes les cartes secrètes actives. Ton Sceau Secret est conservé.");
        } else {
          toast.error(openingFailureMessage(reason));
        }
        void queryClient.invalidateQueries({ queryKey: gameQuery(userId).queryKey });
      } finally {
        openingLock.current = false;
        setServerOpening(false);
        if (currentUserId.current === userId) {
          try{setPendingOpening(readPendingBeta2Opening(userId));}catch{setPendingOpening(null);}
        }
      }

      return;
    }


    setGhostOpening(null);
    const selectionScrollY = window.scrollY;
        let currentPity: number;

    try {
      const saved = getGuestPity(userId || "guest");

      if (userId && saved === undefined && pity.data === undefined) {
        toast.error(
          pity.isError
            ? "Compteur Mythique serveur indisponible."
            : "Chargement du compteur Mythique en cours."
        );
        return;
      }

      currentPity = saved ?? (userId ? Number(pity.data) : 0);

      if (
        !Number.isInteger(currentPity) ||
        currentPity < 0 ||
        currentPity > PITY_LIMIT
      ) {
        toast.error("Compteur Mythique invalide.");
        return;
      }
    } catch {
      toast.error("Impossible de lire le compteur Mythique local.");
      return;
    }

    const rewardType = category.startsWith("local-reward:")
      ? category.slice("local-reward:".length)
      : undefined;

    const supportedRewards = [
      "classique", "rare", "epique", "legendaire",
      "divin_1", "divin_2",
      "divin_3", "divin_ultime",
    ];

    if (rewardType && !supportedRewards.includes(rewardType)) {
      toast.error("Ce booster de recompense n'est pas encore disponible.");
      return;
    }

    const rewardBooster = rewardType as RewardBooster | undefined;

    if (rewardBooster) {
      const available = getGuestState().levelRewards?.boosters[rewardBooster] ?? 0;

      if (available < count) {
        toast.error("Stock de boosters de recompense insuffisant.");
        return;
      }
    }

    const unitPrice = rewardBooster ? 0 : boosterZenPrice(category);
    const isPaidPack = unitPrice > 0;
    const zenCost = count * unitPrice;
    if (isPaidPack) {
      if (getGuestState().zen < zenCost) {
        toast.error(`Il te faut ${zenCost.toLocaleString("fr-FR")} Zen pour ouvrir x${count} Booster ${category === "duo" ? "Duo" : "Zenkai"}.`);
        return;
      }
    } else if (!rewardBooster && betaBoosters < count) {
      toast.error(`Stock insuffisant (${betaBoosters} / ${MAX_BETA_BOOSTERS} boosters). Attends le timer !`);
      return;
    }
    if (!session && !guest) {
      navigate({ to: "/auth" });
      return;
    }
    const localPack = PACKS.find((item) => item.id === (rewardBooster ? "shonen" : category));
    if (!localPack) {
      toast.error("Ce type de booster n’est pas disponible.");
      return;
    }
    let localDraw: PulledCard[];
let rawDraw: PulledCard[];
    let ownedIdsBeforeOpen: string[];
    try {
      ownedIdsBeforeOpen = getGuestCollection().map((row) => row.card_id);
      rawDraw = rewardBooster?.startsWith("divin_")
        ? createLocalGuestDraw(
            cards, localPack.id, count, undefined,
            currentPity, rewardBooster as DivineBooster
          )
        : isGuaranteedBooster(rewardBooster)
          ? createLocalGuestDraw(
              cards, localPack.id, count, undefined,
              currentPity, undefined, rewardBooster
            )
          : createLocalGuestDraw(
              cards, localPack.id, count, undefined, currentPity
            );

localDraw = sortBoosterCardsByRarity(
  markNewBoosterCards([...rawDraw], ownedIdsBeforeOpen)
);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tirage local impossible.");
      return;
    }
    if (!localDraw.length) {
      toast.error("Aucune carte disponible dans ce pack pour le tirage local.");
      return;
    }
   let nextPity = currentPity;

    for (let b = 0; b < count; b++) {
      const gotM = rawDraw
        .slice(b * 5, (b + 1) * 5)
        .some((it) =>
          it.card.rarity === "mythique" &&
          !it.customTranscendance &&
          !heroIsTranscendence(it.card)
        );

      nextPity = gotM
        ? 0
        : Math.min(PITY_LIMIT, nextPity + 1);
    }

    let beforeOpening: ReturnType<typeof getGuestState>;
    let breakdown: OpeningXpBreakdown;

    try {
      beforeOpening = getGuestState();

      breakdown = addGuestCollectionCards(
        localDraw,
        isPaidPack ? zenCost : 0,
        isPaidPack || rewardBooster ? 0 : count,
        {
          account: userId || "guest",
          counter: nextPity,
        },
        count,
        getSubscriptionStockCap(getSubscriptionTier(getPlus(userId ?? null, guest))),
        rewardBooster
      );
    } catch (error) {
      toast.error(error instanceof Error
        ? `Sauvegarde de la collection impossible : ${error.message}`
        : "Sauvegarde de la collection impossible.");
      return;
    }

    try {
      const afterOpening = getGuestState();

      setXpResult({
        before: beforeOpening,
        after: afterOpening,
        breakdown,
        zenCost: isPaidPack ? zenCost : 0,
        ...(rewardBooster ? { consumedReward: rewardBooster } : {}),
        opened: count,
      });
    } catch (error) {
      setXpResult(null);
      console.error("Bilan XP indisponible :", error);
    }

    const divine = rewardBooster?.startsWith("divin_")
      ? rewardBooster as DivineBooster
      : undefined;

    setOpeningTranscendRate(
      getPackDropRate("transcendance", localPack.id) === 0
        ? 0
        : divine
          ? DIVINE_TRANSCEND_RATES[divine]
          : getPackDropRate("transcendance", localPack.id)
    );

    const divineLabels: Record<DivineBooster, string> = {
      divin_1: "DIVIN I",
      divin_2: "DIVIN II",
      divin_3: "DIVIN III",
      divin_ultime: "DIVIN ULTIME",
    };

    setOpeningRateNote(
      divine
        ? `TAUX BOOSTER ${divineLabels[divine]}`
        : localPack.id === "zenkai"
          ? "TAUX BOOSTER ZENKAI"
          : "TAUX STANDARD"
    );

    setLocalPity(nextPity);




    if (phase !== "summary") boosterSelectionScroll.current = selectionScrollY;
    tearRequested.current = false;
    setOpeningPack(localPack.id);
    setPhase("opening");

    setPulled([]);
    setAwake(
      Object.fromEntries(
        localDraw
          .filter((item) => item.transcended)
          .map((item) => [item.userCardId, "transcended" as const]),
      ),
    );
    const started = Date.now();
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(0, 600 - (Date.now() - started))),
    );
    setPulled(localDraw);
    void queryClient.invalidateQueries({ queryKey: ["guest-collection"] });
    setLastOpening({ count, category, useBonus });
    setOpened(count);



    const prevOp = Number(localStorage.getItem("zenkai_beta_opened") || "0");
    localStorage.setItem("zenkai_beta_opened", String(prevOp + count));
    window.scrollTo({ top: 0, behavior: "smooth" });
    await revealAfterOpening();
  }

  function activateMythicSeal() {
    if (busy) return;

    if (import.meta.env.MODE === "beta2") {
      void open(1, "reward:sceau_mythique");
      return;
    }


    if (!session && !guest) {
      navigate({ to: "/auth" });
      return;
    }

    try {
      const before = getGuestState();

      if ((before.levelRewards?.boosters.sceau_mythique ?? 0) < 1) {
        throw new Error("Aucun Sceau Mythique disponible.");
      }

      const item = drawMythicSeal(cards);

      const revealed = markNewBoosterCards(
        [item],
        before.rows.map(row => row.card_id)
      );

      const breakdown = redeemMythicSeal(item);
      const after = getGuestState();

      setXpResult({
        before,
        after,
        breakdown,
        zenCost: 0,
        consumedReward: "sceau_mythique",
        opened: 1,
      });

      boosterSelectionScroll.current = window.scrollY;

      setOpeningTranscendRate(0);
      setOpeningRateNote("SCEAU MYTHIQUE");
      setOpeningPack("shonen");

      setGhostOpening(null);
      setPulled(revealed);
      setAwake({});
      setLastOpening(null);
      setOpened(1);
      setPhase("reveal");

      void queryClient.invalidateQueries({
        queryKey: ["guest-collection"],
      });

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Activation du Sceau Mythique impossible."
      );
    }
  }

  async function handleOpen(count: number = 1) {
    await open(count, pack);
  }

  async function returnToBoosterSelection() {
    setMangaOpening(null);
    setSecretSealReceipt(null);
    setGhostOpening(null);
    setLastOpening(null);
    setSealSummary(null);
    setXpResult(null);
    setPulled([]);
    setAwake({});
    setOpened(1);
    setPhase("idle");

    setReturningToBoosters(true);
    try {
      const updates = [queryClient.invalidateQueries({ queryKey: ["guest-collection"] })];
      if (userId) {
        updates.push(
          queryClient.invalidateQueries({ queryKey: profileQuery(userId).queryKey }),
          queryClient.invalidateQueries({ queryKey: ["game", userId] }),
          queryClient.invalidateQueries({ queryKey: ["pity", userId] }),
        );
      }
      await Promise.all(updates);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `Actualisation des données impossible : ${error.message}`
          : "Actualisation des données impossible. Réessaie.",
      );
    } finally {
      setReturningToBoosters(false);
    }
  }

  function finishAwakeningCinema() {
    if (!awakening || mangaOpening?.userId !== userId || phase !== "awakening-cinema") return;
    if (awakening.ordinaryCards.length || awakening.ordinaryManga.length) setPhase("reveal");
    else setPhase(ghostOpening ? "ghost" : "awakening-final");
  }

  function finishNormalReveal() {
    if (secretSealReceipt) {
      if (secretSealReceipt.userId !== userId) return;
      try {
        acknowledgeBeta2Opening(secretSealReceipt.userId, secretSealReceipt.requestId);
        setPendingOpening(readPendingBeta2Opening(secretSealReceipt.userId));
      } catch (reason) {
        console.error("[Zenkai] Confirmation Sceau Secret impossible", reason);
        toast.error("Tirage sauvegardé. Reprends le reçu en attente si nécessaire.");
      }
    }
    if (ghostOpening && ghostOpening.userId === userId) {
      setPhase("ghost");
      return;
    }
    if (awakening) { setPhase("awakening-final"); return; }
    if (mangaOpening && mangaOpening.userId === userId) {
      finishMangaOpening();
      return;
    }
    setPhase("summary");
    if (beta2 && userId) void queryClient.invalidateQueries({ queryKey: ["beta2-secrets", userId] });
  }

  function finishGhostReveal() {
    if (!ghostOpening || ghostOpening.userId !== userId) return;
    if (awakening) { setPhase("awakening-final"); return; }
    if (mangaOpening && mangaOpening.userId === userId) {
      finishMangaOpening();
      return;
    }
    try {
      acknowledgeBeta2Opening(ghostOpening.userId, ghostOpening.requestId);
      setPendingOpening(readPendingBeta2Opening(ghostOpening.userId));
    } catch (reason) {
      console.error("[Zenkai] Confirmation Ghost Pack impossible", reason);
      toast.error("Tirage sauvegardé. Reprends le reçu en attente si nécessaire.");
    }
    setPhase("summary");
    void queryClient.invalidateQueries({ queryKey: ["beta2-secrets", ghostOpening.userId] });
  }

  function finishMangaOpening() {
    if (!mangaOpening || mangaOpening.userId !== userId) return;
    try {
      acknowledgeBeta2Opening(mangaOpening.userId, mangaOpening.requestId);
      setPendingOpening(readPendingBeta2Opening(mangaOpening.userId));
    } catch (reason) {
      console.error("[Zenkai] Confirmation Manga impossible", reason);
      toast.error("Tirage sauvegardé. Reprends le reçu en attente si nécessaire.");
    }
    setPhase("summary");
    void queryClient.invalidateQueries({ queryKey: mangaCatalogueKey(mangaOpening.userId) });
    void queryClient.invalidateQueries({ queryKey: ["beta2-secrets", mangaOpening.userId] });
  }

  const onAwaken = (id: string, r: "transcended" | "failed") => setAwake((a) => ({ ...a, [id]: r }));
 const pityCount = localPity;

  function selectFilter(filter: PackFilter) {
    setPackFilter(filter);
    if (filter === "zen") setPack("zenkai");
    if (filter === "free" && boosterZenPrice(pack)) setPack("shonen");
  }

  function renderCardReveal(secretChange?: (active: boolean) => void) {
    return (
    <CardReveal
                transcendRate={openingTranscendRate}
                transcendRateNote={openingRateNote}
                transcendanceGuaranteed={
                  sealSummary?.reward === "sceau_transcendance"
                }
                cards={awakening ? awakening.ordinaryCards : normalPulled}
                mangaCards={awakening ? awakening.ordinaryManga : mangaOpening?.userId === userId ? mangaOpening?.cards : undefined}
                completionLabel={awakening ? "Continuer l’ouverture" : "Voir le récapitulatif"}
                {...(awakening ? { progressTotal: displayedPulled.length + (mangaOpening?.cards.length ?? 0) } : {})}
                awakened={awake}
                onAwaken={onAwaken}
                secretSealAudio={!!secretChange}
                onSecretCinematicChange={secretChange}
                onDone={secretChange ? () => { secretChange(false); finishNormalReveal(); } : finishNormalReveal}
                backTheme={{ image: openingCardBack }}
              />
    );
  }

  function renderAwakeningFinal() {
    if (!awakening || !mangaOpening) return null;
    const total = displayedPulled.length + mangaOpening.cards.length;
    return <CardReveal key={`awakening-final-${mangaOpening.requestId}`}
      cards={awakening.finalClassic} mangaCards={awakening.finalManga}
      awakened={awake} onAwaken={onAwaken} backTheme={{ image: openingCardBack }}
      lockSkip transcendanceGuaranteed transcendRateNote="MANGA AWAKENING"
      progressOffset={total - awakening.finalClassic.length - awakening.finalManga.length} progressTotal={total}
      onDone={finishMangaOpening} />;
  }

  function renderOpeningSummary() {
    return (
          <Summary
            items={displayedPulled} mangaItems={mangaOpening?.userId === userId ? mangaOpening?.cards ?? [] : []}
            awakening={awakening ?? null}
            opened={opened}
            awake={awake}
            onAwaken={onAwaken}
            best={best}
            signedIn={!!session}
            onReturnToBoosters={returnToBoosterSelection}
            reopenButton={renderReopenButton()}
          />
    );
  }

  if (mangaOpening && mangaOpening.userId !== userId) return null;
  return (
    <div data-opening-phase={phase} className="booster-hub mx-auto flex w-full max-w-7xl flex-col items-center px-4 pb-12 pt-6">
      {awakening && mangaOpening && phase !== "idle" && <MangaAwakeningTheme key={mangaOpening.requestId} recap={phase === "summary"} />}
      {preloadSecretTheme && <audio key={userId} ref={secretThemeRef} src={SECRET_SEAL_THEME} preload="auto" aria-hidden="true" hidden />}
      {(phase === "reveal" || phase === "ghost" || phase === "summary" || phase === "awakening-final") && <h1 className="sr-only">Ouverture du booster</h1>}
      {(phase === "idle" || phase === "opening" || phase === "tearing") && (
        <>
          <p className="game-eyebrow"><Sparkles className="size-3.5" /> LE HUB DES COLLECTIONNEURS</p>
                      <section onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)} className="relative w-full overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-500/15 via-surface/95 to-surface p-4 shadow-2xl max-sm:p-3 sm:p-9">
        <div className="grid items-center gap-8 max-sm:gap-3 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">
              {boosterZenPrice(heroPack) ? "Booster Premium • Zen" : "Catégorie de pack • Gratuit"}
            </p>
            <h1 className="mt-2 max-sm:mt-1 font-display text-3xl max-sm:text-2xl font-black tracking-tight sm:text-5xl lg:text-6xl">
              {heroPackInfo.label}
            </h1>
            <p className="mt-3 max-sm:mt-2 max-w-xl text-sm max-sm:text-xs text-muted-foreground sm:text-base">
             {heroPackInfo.hint} — 5 cartes par ouverture, Épique garantie
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3 max-sm:mt-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2">
              <Button variant="hero" size="lg" className="w-full rounded-full px-7 font-bold shadow-lg max-sm:h-auto max-sm:min-h-11 max-sm:whitespace-normal max-sm:px-2 max-sm:text-xs sm:w-auto" onClick={() => { setPack(heroPack); void open(1, heroPack); }} disabled={phase !== "idle" || (!boosterZenPrice(heroPack) && betaBoosters <= 0) || beta2OpeningDisabled(1, heroPack)}>
                {boosterZenPrice(heroPack) > 0 ? `Ouvrir le pack (${boosterZenPrice(heroPack)} Zen)` : betaBoosters > 0 ? "Ouvrir le pack" : "Stock vide"}
              </Button>
              <Button variant="glass" size="lg" className="w-full rounded-full px-6 max-sm:h-auto max-sm:min-h-11 max-sm:px-2 max-sm:text-xs sm:w-auto" onClick={() => { setPack(heroPack); setIsPackPreviewOpen(true); }}>
                Voir le booster
              </Button>
            </div>
            <div className="mt-7 flex items-center gap-2 max-sm:mt-3 max-sm:justify-center" aria-label="Changer de catégorie">
              {PACKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setHeroPack(item.id); setHeroRestart((v) => v + 1); }}
                  title={item.label}
                  className={cn(
                    "h-2 rounded-full transition-all",
                    item.id === heroPack ? "w-8 bg-amber-400" : "w-2 bg-white/25 hover:bg-white/50",
                  )}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center justify-center py-2 max-sm:py-0">
            <div className="relative flex h-44 w-64 max-sm:h-32 max-sm:w-56 items-center justify-center sm:h-56 sm:w-80">
              {featuredPopularCards.map((card, idx) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => { setPack(heroPack); setIsPackPreviewOpen(true); }}
                  className={cn(
                    "group absolute h-40 w-28 max-sm:h-28 max-sm:w-20 overflow-hidden rounded-2xl border-2 border-rose-500/85 bg-surface shadow-[0_14px_34px_rgba(244,63,94,0.45)] transition-transform duration-300 hover:scale-105 sm:h-52 sm:w-36",
                    idx === 0 && "-translate-x-14 -rotate-12 opacity-90 sm:-translate-x-20",
                    idx === 1 && "z-10 scale-105 border-rose-400",
                    idx === 2 && "translate-x-14 rotate-12 opacity-90 sm:translate-x-20",
                  )}
                >
                  <img src={card.rarity === "duo" ? duoCarouselImage(card.image_url) : card.image_url ?? ""} alt={card.name} className="h-full w-full object-cover" loading="eager" fetchPriority="high" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-2 py-2 text-center">
                    <p className="truncate text-[11px] font-bold text-white">{card.name}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-white/10 pt-4 text-xs max-sm:mt-3 max-sm:grid-cols-2 max-sm:gap-2 max-sm:pt-3 max-sm:text-[10px] sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:text-sm">
          <span className="inline-flex items-center gap-2 text-muted-foreground max-sm:col-span-2 max-sm:gap-1">
            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300"><Package className="size-3.5" /></span>
            <strong className="text-foreground">{betaBoosters}/{MAX_BETA_BOOSTERS}</strong> boosters gratuits{betaBoosters < MAX_BETA_BOOSTERS ? ` • +1 dans ${String(Math.floor(nextBoosterSec / 60)).padStart(2, "0")}:${String(nextBoosterSec % 60).padStart(2, "0")}` : ""}
          </span>
          <span className="inline-flex items-center gap-2 text-muted-foreground max-sm:gap-1">
            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300"><Sparkles className="size-3.5" /></span>
            <strong className="text-foreground">{readyQuests}</strong> missions disponibles
          </span>
          <span className="inline-flex items-center gap-2 text-muted-foreground max-sm:gap-1">
            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300"><Clock className="size-3.5" /></span>
            <strong className="text-foreground">J{dailyLogin.day}/7</strong> série de connexion
          </span>
          <span className="inline-flex items-center gap-2 text-muted-foreground max-sm:col-span-2 max-sm:gap-1">
            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300"><Sparkles className="size-3.5" /></span>
           <strong className="text-foreground">{Math.max(0, PITY_LIMIT - (pityCount ?? 0))}</strong> boosters avant Mythique garantie
</span>
        </div>
      </section>


          {phase === "idle" && (
            <div className="mt-8 grid w-full min-w-0 gap-8 max-sm:mt-4 max-sm:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
              <section className="min-w-0">
                {beta2 && pendingOpening && <Button variant="hero" className="mb-4 h-auto min-h-9 w-full max-w-full whitespace-normal break-words px-3 py-2 text-center leading-snug sm:w-auto sm:px-4" disabled={busy} onClick={()=>void open(pendingOpening.count,pendingOpening.reward?`reward:${pendingOpening.reward}`:pendingOpening.pack,!!pendingOpening.useBonus)}>Reprendre le tirage en attente (sans double débit)</Button>}
                <div className="flex flex-wrap items-center gap-4">
                  <h2 className="text-xl font-black sm:text-2xl">Choisis ton booster</h2>
                  <div role="group" aria-label="Filtrer les boosters" className="flex flex-wrap gap-2">
                    {([["free", "Gratuits"], ["zen", "Boosters Zen"], ["all", "Tous"]] as const).map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={packFilter === value} onClick={() => selectFilter(value)}
                        className={cn("rounded-full px-4 py-2 text-xs font-bold transition-colors", packFilter === value ? "bg-amber-400 text-black shadow-[0_0_20px_-6px_rgba(251,191,36,0.65)]" : "border border-white/10 bg-white/5 text-muted-foreground hover:text-foreground")}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {packFilter !== "free" && (
                  <p className="mt-4 flex items-center gap-2 text-xs text-amber-400" role={localZenError ? "alert" : undefined}>
                    <Gem className="size-4" aria-hidden />
                    {localZenError ? "Solde local indisponible" : localZen === null ? "Chargement du solde…" : `${localZen.toLocaleString("fr-FR")} Zen disponibles${beta2 ? "" : " (local)"}`}
                  </p>
                )}
                <div
                  role="radiogroup"
                  aria-label="Catégorie de booster"
                  className={cn(
                    "booster-selection-grid mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4",
                    packFilter === "zen" && "max-sm:grid-cols-2",
                  )}
                >
                  {PACKS.filter((p) => packFilter === "all" || (packFilter === "zen" ? boosterZenPrice(p.id) : !boosterZenPrice(p.id))).map((p) => (
                    <PackOption key={p.id} info={p} selected={pack === p.id} onSelect={() => {
                      setPack(p.id);
                      setIsPackChoiceOpen(true);
                    }} />
                  ))}
                </div>
                <RewardBoosters
        serverInventory={beta2 ? game.data?.reward_packs : undefined}
        serverError={beta2 && game.isError}
                  disabled={!ready || busy}
                  onOpen={(booster, count) => {
                    if (booster === "sceau_transcendance" || booster === "sceau_duo" || booster === "sceau_secret") {
                      if (beta2) {
                        void open(1, `reward:${booster}`);
                      }
                    } else if (booster === "sceau_mythique") {
                      activateMythicSeal();
                    } else {
                      void open(count, `local-reward:${booster}`);
                    }
                  }}
                />
              </section>
              <aside aria-label="Détails du booster" className="h-fit min-w-0 rounded-2xl border border-amber-400/15 bg-surface p-4 shadow-xl lg:sticky lg:top-24">
                <div className="flex items-center gap-3">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg">
                    <BoosterArtwork src={PACK_ARTWORK_BY_PACK[pack]} alt={`Pochette ${packInfo.label}`} />
                  </div>
                  <div className="min-w-0"><h2 className="font-bold">{packInfo.label}</h2><p className="mt-1 text-xs text-muted-foreground">{packInfo.hint}</p></div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/5 bg-black/20 p-3"><strong>{CARDS_PER_BOOSTER}</strong><p className="text-[10px] text-muted-foreground">cartes par booster</p></div>
                  <div className="rounded-xl border border-white/5 bg-black/20 p-3"><strong>{boosterZenPrice(pack) ? "Taux boostés" : "Taux standard"}</strong><p className="text-[10px] text-muted-foreground">{"par carte"}</p></div>

{boosterZenPrice(pack) ? (
  <>
    <div className="rounded-xl border border-white/5 bg-black/20 p-3">
      <strong>{String(getPackDropRate(pack === "duo" ? "duo" : "transcendance", pack)).replace(".", ",")} %</strong>
      <p className="text-[10px] text-muted-foreground">
        chance {pack === "duo" ? "Duo" : "Transcendance"} par carte
      </p>
    </div>
    <div className="rounded-xl border border-white/5 bg-black/20 p-3">
      <strong>{boosterZenPrice(pack).toLocaleString("fr-FR")} Zen</strong>
      <p className="text-[10px] text-muted-foreground">
        prix par booster
      </p>
    </div>
  </>
) : (
  <>
<div className="rounded-xl border border-white/5 bg-black/20 p-3">

                    <strong>
  {Math.max(0, PITY_LIMIT - (pityCount ?? 0))} boosters
</strong>
<p className="text-[10px] text-muted-foreground">
  avant Mythique garantie ({PITY_LIMIT} boosters)
</p>
<div
  role="progressbar"
  aria-label="Garantie Mythique"
  aria-valuemin={0}
  aria-valuemax={PITY_LIMIT}
  aria-valuenow={pityCount ?? 0}
  className="mt-2 h-1 rounded-full bg-white/10"
>
  <div
    className="h-full rounded-full bg-amber-400"
    style={{ width: `${Math.min(100, (pityCount ?? 0) / PITY_LIMIT * 100)}%` }}
  />
</div>
</div>
                  <div className="rounded-xl border border-white/5 bg-black/20 p-3">
                    <strong>{betaBoosters}/{MAX_BETA_BOOSTERS}</strong>
                    <p className="text-[10px] text-muted-foreground">boosters en stock</p>
                    {betaBoosters < MAX_BETA_BOOSTERS && <p className="mt-1 text-[10px] text-muted-foreground">+1 dans {formatCountdown(nextBoosterSec * 1000)}</p>}
                  </div>
  </>
)}
</div>
                <div className="mt-4 [&>button]:w-full">
                  <BoosterPreviewDialog mangaData={mangaData} cards={cards} pack={pack} packLabel={packInfo.label} open={isPackPreviewOpen} onOpenChange={setIsPackPreviewOpen} ownedCardIds={ownedCardIds} officialCatalogue={beta2} catalogueUnavailable={catalogueError || cataloguePlaceholder} onRetryCatalogue={() => { void refetchCatalogue(); }} ownershipError={guestCollection.isError} onRetryOwnership={() => { void guestCollection.refetch(); }} />
                </div>
                <BoosterDropRates pack={pack} official={beta2} mangaData={mangaData} duoSecretAvailable={!catalogueError && !cataloguePlaceholder && cards.some(card => card.id === "izuku-katsuki-duo-secret" && card.rarity === "secrete")} />
                <div role="radiogroup" aria-label="Quantité de boosters" className="mt-4 flex gap-2">
                  {OPEN_COUNTS.map((n) => (
                    <Button key={n} role="radio" aria-checked={quantity === n} variant={quantity === n ? "hero" : "glass"} className="min-w-0 flex-1 px-1" onClick={() => setQuantity(n)}>{n}x</Button>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
                  {[1, 10].map((count) => <Button key={count} size="lg" className="h-auto min-h-11 whitespace-normal px-2" disabled={!ready || busy || beta2OpeningDisabled(count, pack)} onClick={() => open(count)}>{boosterZenPrice(pack) ? `Acheter x${count}` : `Ouvrir x${count}`}</Button>)}
                </div>
                <Button size="lg" className={cn("mt-3 h-auto min-h-11 w-full whitespace-normal rounded-full bg-amber-400 px-3 text-center font-bold text-black hover:bg-amber-300 sm:flex", quantity === 5 ? "flex" : "hidden")} disabled={!ready || busy || beta2OpeningDisabled(quantity, pack)} onClick={() => open(quantity)}>
                  {boosterZenPrice(pack) ? `Acheter et ouvrir · ${(quantity * boosterZenPrice(pack)).toLocaleString("fr-FR")} Zen` : `Ouvrir · Gratuit${profile.data ? ` (${betaBoosters} restants)` : ""}`}
                </Button>
                {beta2 && !pendingOpening && beta2OpeningIssue(quantity, pack) && <p className="mt-2 text-center text-xs text-muted-foreground" role="status">{beta2OpeningIssue(quantity, pack)}</p>}
                {!boosterZenPrice(pack) && profile.data && <p className="mt-2 text-center text-xs text-muted-foreground"><Clock className="mr-1 inline size-3" />{betaBoosters >= MAX_BETA_BOOSTERS ? "Stock plein" : `Prochain gratuit dans ${formatCountdown(nextBoosterSec * 1000)}`}</p>}
                {!beta2 && pack === "zenkai" && <p className="mt-2 text-xs text-muted-foreground">Achat indisponible : les règles Zen doivent être ajoutées au serveur.</p>}
                {guest && <p className="mt-2 text-xs text-muted-foreground">Mode invité : tirages simulés, cartes sauvegardées dans la collection locale.</p>}
              </aside>
              <Dialog open={isPackChoiceOpen} onOpenChange={setIsPackChoiceOpen}>
                <DialogContent className="z-[999] border-amber-400/30 bg-slate-950">
                  <DialogHeader className="pr-8">
                    <DialogTitle>Ouvrir {packInfo.label}</DialogTitle>
                    <DialogDescription>
                      {pack === "duo" ? "Booster exclusif Duo · Paiement en Zen." : !ready ? "Chargement de la session…" : pack === "zenkai" ? "Taux doublés sur tout le catalogue · Paiement en Zen." : beta2 ? "Tirages sauvegardés sur ton compte." : "Tirages locaux sauvegardés dans cette collection."}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-3">
                    {[1, 5, 10].map((count) => (
                      <Button
                        key={count}
                        variant="hero"
                        className="min-h-12"
                        disabled={!ready || busy || beta2OpeningDisabled(count, pack)}
                        onClick={() => {
                          setIsPackChoiceOpen(false);
                          void open(count);
                        }}
                      >
                        Ouvrir x{count} · {boosterZenPrice(pack) > 0
                          ? `${(count * boosterZenPrice(pack)).toLocaleString("fr-FR")} Zen`
                          : "Gratuit"}
                      </Button>
                    ))}
                    <Button
                      type="button"
                      variant="link"
                      className="min-h-11"
                      onClick={() => {
                        setIsPackChoiceOpen(false);
                        setIsPackPreviewOpen(true);
                      }}
                    >
                      Voir les cartes du pack
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </>
      )}

      {phase !== "idle" && <p className="text-center text-xs text-muted-foreground">{beta2 ? "Tirage sauvegardé sur ton compte." : "Tirage local sauvegardé dans ta collection."}</p>}
      {phase === "summary" && (
        <Button
          type="button"
          variant="hero"
          className="mb-4 mt-2 min-h-11 w-full self-start sm:w-auto"
          onClick={returnToBoosterSelection}
        >
          ← Boosters
        </Button>
      )}

      {phase === "summary" && renderReopenButton()}

      {phase === "summary" && sealSummary && (
        <SealXpSummary result={sealSummary} />
      )}



      {phase === "summary" && xpResult && (
        <OpeningXpSummary result={xpResult} />
      )}

      {phase !== "idle" && <section className={cn("opening-stage flex min-h-[350px] w-full items-center justify-center", phase === "opening" || phase === "tearing" ? "fixed inset-0 z-[1000] overflow-y-auto bg-background px-4" : "relative mt-0 bg-transparent")}>

        {secretSealReceipt && (phase === "reveal" || phase === "summary") ? (
          secretSealReceipt.userId === userId ? (
            <SecretSealOpening key={secretSealReceipt.requestId} audioRef={secretThemeRef}>
              {secretChange => phase === "reveal" ? renderCardReveal(secretChange) : renderOpeningSummary()}
            </SecretSealOpening>
          ) : null
        ) : phase === "awakening-cinema" ? (
          awakening ? <MangaAwakeningCinema onDone={finishAwakeningCinema} /> : null
        ) : phase === "awakening-final" ? (
          renderAwakeningFinal()
        ) : phase === "reveal" ? (
          renderCardReveal()
        ) : phase === "ghost" ? (
          ghostOpening && ghostOpening.userId === userId ? (
            <GhostPackOpening
              key={ghostOpening.requestId}
              cards={ghostOpening.cards}
              awakening={!!awakening}
              onDone={finishGhostReveal}
            />
          ) : null
        ) : phase === "summary" ? (
          renderOpeningSummary()
        ) : (
          <div className="flex flex-col items-center gap-3">
              <BoosterPack
                showEffects={false}
                cleanPack={true}
                ultimate={celestialOpening}
                state={phase === "tearing" ? "tearing" : "opening"}
                accent={openingPackInfo.accent}
                category={openingPackInfo.label}
                artwork={PACK_ARTWORK_BY_PACK[openingPack]}
                backImage={openingCardBack}
                beam={mangaOpening && mangaOpening.userId === userId && mangaOpening.cards.length > 0 ? "manga" : tearBeam}
                onTear={requestTear}
              />
              {phase === "opening" && <p className="text-center text-xs text-muted-foreground">Appuie ou glisse horizontalement pour déchirer le booster, ou laisse l'animation continuer.</p>}
          </div>
        )}
      </section>}

    </div>
  );
}

function PackOption({ info, selected, onSelect }: { info: (typeof PACKS)[number]; selected: boolean; onSelect: () => void }) {
  const exclusive = boosterZenPrice(info.id);
  return (
    <button type="button" role="radio" aria-label={info.label} aria-checked={selected} onClick={onSelect}
      className="group min-w-0 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
      <div data-pack-option={info.id} className={cn("relative mx-auto aspect-[2/3] w-full overflow-hidden rounded-xl transition-transform duration-300 motion-safe:group-hover:[transform:perspective(900px)_rotateY(-4deg)_translateY(-4px)]", selected && "ring-2 ring-amber-400 shadow-[0_0_24px_-8px_rgba(251,191,36,0.7)]")}>
        <BoosterArtwork
          src={PACK_ARTWORK_BY_PACK[info.id]}
          alt={`Booster ${info.label}`}
          priority={info.id === "duo"}
          className="rounded-xl"
        />
      </div>
      <span className="mt-2 block break-words text-sm font-bold text-foreground">{info.label}</span>
      <span className={cn("mt-1 block text-xs font-semibold", exclusive ? "text-amber-400" : "text-muted-foreground")}>{exclusive ? `${boosterZenPrice(info.id)} Zen` : "Gratuit"}</span>
    </button>
  );
}

const DUO_BOOSTER_COST = 250;

function boosterZenPrice(pack: string): number {
  return pack === "duo"
    ? DUO_BOOSTER_COST
    : pack === "zenkai"
      ? ZENKAI_BOOSTER_COST
      : 0;
}

function Summary({
  items, mangaItems = [], awakening = null, opened, awake, onAwaken, best, signedIn, onReturnToBoosters, reopenButton,
}: {
  items: PulledCard[];
  mangaItems?: readonly MangaIssue[];
  awakening?: MangaAwakeningPresentation | null;
  opened: number;
  awake: Awake;
  onAwaken: (id: string, r: "transcended" | "failed") => void;
  best: Rarity | null;
  signedIn: boolean;
  onReturnToBoosters: () => void;
  reopenButton?: import("react").ReactNode;
}) {
  const renderManga = ({card,serial,issueId}: MangaIssue, guaranteed = false) => (
    <div key={issueId} data-awakening-guaranteed={guaranteed ? "manga" : undefined} className="relative flex min-w-0 animate-card-in flex-col items-center gap-2">
      <MangaCardView card={card} serial={serial} zoomable summary />
      <span className="pointer-events-none absolute right-0 top-0 z-30"><NewCardBadge inRow /></span>
      <span className="text-xs font-black text-foreground">MANGA</span>
    </div>
  );
  const renderClassic = (p: PulledCard, i: number, guaranteed = false) => (
    <SummaryCard key={p.userCardId} item={p} delay={(i % CARDS_PER_BOOSTER) * 90}
      state={awake[p.userCardId]} onAwaken={onAwaken} guaranteed={guaranteed} />
  );
  return (
    <div className="relative flex w-full flex-col items-center">
      <h2 className="text-xl font-black sm:text-2xl">{opened === 1 ? "Récapitulatif" : `Récapitulatif — ${items.length + mangaItems.length} cartes`}</h2>
      {mangaItems.length > 0 ? <p className="mt-1 text-sm font-bold text-foreground">Meilleure rarete : Manga - +{(mangaItems.length * MANGA_XP).toLocaleString("fr-FR")} XP Manga</p> : best && (
        <p className="mt-1 text-sm text-muted-foreground">
          Meilleure rareté : <span className={cn("font-semibold", RARITY[best].text)}>{RARITY[best].label}</span>
        </p>
      )}
      <div className="mx-auto mt-4 grid w-full max-w-5xl grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {awakening?.summaryManga.map(issue => renderManga(issue, true))}
        {awakening?.summaryClassic.map((p, i) => renderClassic(p, i, true))}
        {mangaItems.filter(m => !awakening?.issueIds.has(m.issueId)).map(issue => renderManga(issue))}
        {[...items].filter(p => !awakening?.copyIds.has(p.userCardId)).sort((a, b) => {
          const aRarity = a.transcended || a.customTranscendance || awake[a.userCardId] === "transcended" ? "transcendance" : a.card.rarity;
          const bRarity = b.transcended || b.customTranscendance || awake[b.userCardId] === "transcended" ? "transcendance" : b.card.rarity;
          return rarityRank(aRarity) - rarityRank(bRarity);
        }).map((p, i) => renderClassic(p, i))}
      </div>
      <div className="mt-6 w-full">{reopenButton}</div>
      <Button variant="hero" size="lg" className="mt-6 rounded-full" onClick={onReturnToBoosters}>
        Retour aux boosters
      </Button>
      {signedIn && (
        <Link to="/collection" className="mt-6 text-sm font-semibold text-primary hover:underline">Voir ma collection</Link>
      )}
    </div>
  );
}

function SummaryCard({ item, delay, state, onAwaken, guaranteed = false }: { item: PulledCard; delay: number; state?: "transcended" | "failed" | undefined; onAwaken: (id: string, r: "transcended" | "failed") => void; guaranteed?: boolean }) {
  const card: Card = item.card;
  return (
    <div data-awakening-guaranteed={guaranteed ? (item.customTranscendance ? "transcendance" : "mythique") : undefined} className="relative flex min-w-0 animate-card-in flex-col items-center gap-2" style={{ animationDelay: `${delay}ms` }}>
      <ZoomableCollectionCard card={card} transcended={state === "transcended" || item.transcended === true} customTranscendance={item.customTranscendance === true} allowSecretReplay={false} />
      {item.isNew && <span className="pointer-events-none absolute right-0 top-0 z-30"><NewCardBadge inRow /></span>}
    </div>
  );
}


/** Affichage des probabilites par carte, et du bonus Manga par booster. */
export function BoosterDropRates({
  pack = "shonen",
  official = false,
  duoSecretAvailable = false,
  mangaData,
}: {
  pack?: PackId;
  official?: boolean;
  duoSecretAvailable?: boolean;
  mangaData?: MangaCatalogue | undefined;
}) {
  const showSecret = official && ["shonen", "protagoniste", "antagoniste", "zenkai"].includes(pack);
  const mangaRate = official ? mangaPackRate(mangaData, pack) : null;
  const eveilRate = official ? mangaEveilPackRate(mangaData, pack) : null;
  return (
    <div className="mt-5 text-left">
      <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Chance par booster <span className="font-normal normal-case tracking-normal">· par carte{mangaRate !== null && " · Manga par booster"}</span></h3>
      <ul className="mt-3 space-y-2">
        {(["commune", "non_commune", "rare", "epique", "legendaire", "mythique", pack === "duo" ? "duo" : "transcendance", ...(showSecret ? ["secrete"] as const : [])] as const).filter(rarity =>
          rarity !== "transcendance" ||
          getPackDropRate(rarity, pack) > 0
        ).map((rarity) => {
          const rate = rarity === "secrete" ? (pack === "zenkai" ? 0.006 : pack === "shonen" ? 0.003 : pack === "protagoniste" ? 0.002 : pack === "antagoniste" ? 0.001 : 0) : getPackDropRate(rarity, pack);
          return <li key={rarity} className="grid grid-cols-[minmax(0,1fr)_minmax(40px,1fr)_auto] items-center gap-2 text-[10px]">
            <span className="truncate text-muted-foreground">{RARITY[rarity].label}</span>
            <span aria-hidden className="h-1 overflow-hidden rounded-full bg-white/10"><span className={cn("block h-full min-w-px rounded-full", RARITY[rarity].bg)} style={{ width: `${rate}%` }} /></span>
            <span className="tabular-nums">{String(rate).replace(".", ",")} %</span>
          </li>;
        })}
        {mangaRate !== null && (
          <li className="grid grid-cols-[minmax(0,1fr)_minmax(40px,1fr)_auto] items-center gap-2 text-[10px]">
            <span className="truncate text-muted-foreground">Manga</span>
            <span aria-hidden className="h-1 overflow-hidden rounded-full bg-white/10"><span className={cn("block h-full rounded-full bg-violet-400", mangaRate > 0 && "min-w-px")} style={{ width: `${mangaRate}%` }} /></span>
            <span className="tabular-nums">{String(mangaRate).replace(".", ",")} %</span>
          </li>
        )}
        {eveilRate !== null && (
          <li className="grid grid-cols-[minmax(0,1fr)_minmax(40px,1fr)_auto] items-center gap-2 text-[10px]">
            <span className="truncate text-amber-300">Manga Éveil</span>
            <span aria-hidden className="h-1 overflow-hidden rounded-full bg-white/10"><span className={cn("block h-full rounded-full bg-amber-400", eveilRate > 0 && "min-w-px")} style={{ width: `${eveilRate}%` }} /></span>
            <span className="tabular-nums">{String(eveilRate).replace(".", ",")} %</span>
          </li>
        )}
        {official && pack === "duo" && duoSecretAvailable && (
          <li className="flex items-center justify-between gap-2 text-[10px]">
            <span className="font-semibold text-violet-300">Duo Secrète</span>
            <span className="tabular-nums">0,0005 % par tentative</span>
          </li>
        )}
      </ul>
    </div>
  );
}
