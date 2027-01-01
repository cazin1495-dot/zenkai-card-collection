import { ProfileAvatarAura } from "@/components/ProfileAvatarAura";
import { daiBannerStateQuery } from "@/lib/dai-banners.beta2";
import { adventStateQuery } from "@/lib/advent.beta2";
import { ADVENT_PROFILE_COSMETICS, adventProfileCosmetic, ownsAdventProfileCosmetic } from "@/lib/advent-profile";
import { readBeta2ProfileAlbums } from "@/lib/secrets.beta2";
import { Wishlist } from "@/components/Wishlist";
import { Beta2AccountSettings } from "@/components/Beta2AccountSettings";
import { collectionQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import { PROFILE_COSMETICS, getShowcaseCapacity } from "@/lib/profile-cosmetics";
import { DEFAULT_PLAYER_PROFILE } from "@/lib/player-profile";
import { profileSettingsQuery, saveBeta2Profile } from "@/lib/profile-settings.beta2";
import { renaissanceProfileLevelQuery, resolveRenaissanceAppearanceLevel } from "@/lib/renaissance-profile-level.beta2";
import type { CSSProperties } from "react";
import { ProfileBannerEditor } from "@/components/ProfileBannerEditor";
import {
  DEFAULT_CUSTOM_BANNER,
  customBannerGradient,
} from "@/lib/profile-banner";
import {
  canEquipCosmetic,
  getProfileCosmetic,
  type CosmeticCategory,
} from "@/lib/profile-cosmetics";
import { useProfileRewards, readProfileRewards } from "@/hooks/use-profile-rewards";
import { ProfileCosmeticSelector } from "@/components/ProfileCosmeticSelector";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { getSubscriptionTier, PLUS_AVATARS, canUseSubscriptionAvatar, setPlus } from "@/lib/subscription";
import { PROFILE_BANNERS as BANNERS, SUBSCRIPTION_TITLES, hasProfileTier, USERNAME_COLORS } from "@/lib/subscription-profile";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Lock, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { notifyGameSuccess } from "@/lib/game-notify";
import { notificationScope } from "@/lib/notifications";
import { AnimeCard } from "@/components/AnimeCard";
import { MangaCardView } from "@/components/MangaCards";
import { mangaSerialLabel } from "@/components/MangaCardArtwork";
import { allMangaCards, mangaCatalogueKey, readMangaCatalogue } from "@/lib/manga.beta2";
import { mangaChaptersEnabled } from "@/lib/manga-chapters-gate";
import { mangaChapterOf, mangaImage, mangaMetadata } from "@/lib/manga-metadata";
import { LocalLevel } from "@/components/LocalLevel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useLevel } from "@/hooks/use-level";
import { useQuests } from "@/hooks/use-quests";
import { useSecretQuests } from "@/hooks/use-secret-quests";
import { usePlayerProfileUsername } from "@/hooks/use-player-profile-username";
import { supabase } from "@/integrations/supabase/client";
import { getGuestCollection } from "@/lib/guest-collection";
import { betaEnded, hasBetaWelcome, resetGuestBetaProgress } from "@/lib/beta";
import { cardsQuery } from "@/lib/queries";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";
import {
  completedAlbumCount,
  claimPlayerUsername,
  getPlayerProfile,
  PLAYER_PROFILE_UPDATED,
  playerUsernameKey,
  PROFILE_FRAMES,
  profileCards,
  profilePortrait,
  profileRarityRank,
  profileTitles,
  savePlayerProfile,
  unlockedProfileFrames,
  validatePlayerProfile,
  type PlayerProfile,
  type ProfileCopy,
} from "@/lib/player-profile";



const beta2 = import.meta.env.MODE === "beta2";

function useOnlineProfileCollection(
  userId: string,
  ready: boolean
) {
  return useQuery({
    ...collectionQuery(userId),
    enabled: ready && !!userId,
  });
}

function useOnlineProfileSettings(
  userId: string,
  ready: boolean
) {
  return useQuery({
    ...profileSettingsQuery(userId),
    enabled: ready && !!userId,
  });
}

const useProfileCollection = beta2
  ? useOnlineProfileCollection
  : (_userId: string, _ready: boolean) => ({
      data: undefined,
      isError: false,
    });

const useProfileSettings = beta2
  ? useOnlineProfileSettings
  : (_userId: string, _ready: boolean) => ({
      data: undefined,
      isError: false,
    });

function useOnlineProfileQuests(userId:string|null){
  const q=useQuery({queryKey:["beta2-profile-albums",userId],queryFn:()=>readBeta2ProfileAlbums(userId??""),enabled:!!userId,staleTime:0});
  return {state:q.data?{albums:q.data}:null,error:q.isError};
}
const useProfileQuests = beta2 ? useOnlineProfileQuests : useQuests;
const useProfileSecrets = useSecretQuests;

const useProfilePlus = beta2
  ? () => ({ state: null, error: false })
  : useZenkaiPlus;

function useOnlineProfileRewards(current: number | null, error: boolean) {
  if (current === null || error) {
    return { rewards: null, error };
  }

  const extraShowcaseSlots =
    Number(current >= 45) +
    Number(current >= 90) +
    Number(current >= 210) +
    Number(current >= 315);

  return {
    rewards: {
      unlockedCosmetics: PROFILE_COSMETICS
        .filter(item => current >= item.level)
        .map(item => item.id),
      extraShowcaseSlots,
      showcaseCapacity: getShowcaseCapacity(extraShowcaseSlots),
    },
    error: false,
  };
}

const useProfileRewardsSource = beta2
  ? useOnlineProfileRewards
  : (_appearanceLevel: number | null, _error: boolean) => useProfileRewards();

export default function PlayerProfileContent({
  onSaved,
}: {
  onSaved: () => void;
}) {
  const { session } = useAuth();

  return (
    <ProfileContent
      key={session?.user.id ?? "guest"}
      onSaved={onSaved}
    />
  );
}

function ProfileContent({ onSaved }: { onSaved: () => void }) {
  const { session, ready, guest } = useAuth();
  const userId = session?.user.id ?? null;
  const usernameStatus = usePlayerProfileUsername();
  const client = useQueryClient();
  const catalog = useQuery(cardsQuery);
  const local = useQuery({
    queryKey: ["guest-collection"],
    queryFn: getGuestCollection,
    enabled: ready && !beta2,
  });

  const online = useProfileCollection(
    userId ?? "", ready
  );

  const settings = useProfileSettings(
    userId ?? "", ready
  );

  const mangaEnabled = beta2 && mangaChaptersEnabled && ready && !!userId;
  const manga = useQuery({
    queryKey: mangaCatalogueKey(userId ?? ""),
    queryFn: () => readMangaCatalogue(userId ?? ""),
    enabled: mangaEnabled,
    staleTime: 0,
    retry: false,
  });
  const ownedManga = useMemo(() => mangaEnabled && !manga.isError
    ? allMangaCards(manga.data).filter(item => item.serial !== null)
    : [], [mangaEnabled, manga.data, manga.isError]);
  const mangaById = useMemo(() => new Map(ownedManga.map(item => [item.card.id, item])), [ownedManga]);

  const copies: readonly ProfileCopy[] | undefined =
    beta2 ? online.data : local.data;

  const quests = useProfileQuests(userId);
  const secrets = useProfileSecrets();
  const level = useLevel();
  const appearance = useQuery({
    ...renaissanceProfileLevelQuery(userId ?? ""),
    enabled: beta2 && ready && !!userId && level.level !== null && !level.error,
  });
  const appearanceLevel = beta2
    ? appearance.isError ? null : resolveRenaissanceAppearanceLevel(level.level, appearance.data)
    : level.level;
  const baseProfileRewards = useProfileRewardsSource(appearanceLevel, level.error || (beta2 && appearance.isError));
  const advent = useQuery({
    ...adventStateQuery(userId ?? ""),
    enabled: beta2 && ready && !!userId,
  });
  const adventOwned = beta2 ? advent.data?.cosmetics ?? [] : [];
  const daiBanners = useQuery({
    ...daiBannerStateQuery(userId ?? ""),
    enabled: beta2 && ready && !!userId,
  });
  const profileRewards = {
    error: baseProfileRewards.error || (beta2 && (advent.isError || daiBanners.isError)),
    rewards: baseProfileRewards.rewards && (!beta2 || (!!advent.data && !!daiBanners.data))
      ? {
          ...baseProfileRewards.rewards,
          unlockedCosmetics: [
            ...baseProfileRewards.rewards.unlockedCosmetics,
            ...(beta2 ? daiBanners.data ?? [] : []),
            ...ADVENT_PROFILE_COSMETICS.filter(item => item.category !== "title" &&
              ownsAdventProfileCosmetic(item.category, item.id, adventOwned)).map(item => item.id),
          ],
        }
      : null,
  };
  const plus = useProfilePlus();
  const subscriptionTier = beta2 || plus.error
    ? "free"
    : getSubscriptionTier(plus.state);

  const [draft, setDraft] = useState<PlayerProfile | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [selector, setSelector] = useState<"avatar" | number | null>(null);
  const [search, setSearch] = useState("");
  const [avatarChoice, setAvatarChoice] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    setAvatarChoice(undefined);
  }, [userId, guest]);
  const [betaWelcome, setBetaWelcome] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [newUsername, setNewUsername] = useState("");

  useEffect(() => { setNewUsername(""); }, [userId]);

  useEffect(() => {
    if (!beta2 || !settings.data) return;

    const value = settings.data;

    setDraft(previous => previous ?? {
      ...DEFAULT_PLAYER_PROFILE,
      bio: value.bio,
      avatarCardId: value.avatarCardId,
      avatarFrame: value.avatarFrame,
      showcaseCardIds: [...value.showcaseCardIds],
      equippedCosmetics: value.equippedCosmetics as PlayerProfile["equippedCosmetics"],
      customBanner: value.customBanner ?? undefined,
      equippedTitle: value.equippedTitle ?? "Novice Zenkai",
      banner: value.banner ?? "solar",
    });
  }, [settings.data]);

  useEffect(() => {
    if (beta2) return;

    const refresh = () => {
      try {
        setDraft(getPlayerProfile());
        setBetaWelcome(hasBetaWelcome());
        setProfileError(false);
      } catch {
        setDraft(null);
        setProfileError(true);
      }
    };
    refresh();
    window.addEventListener(PLAYER_PROFILE_UPDATED, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(PLAYER_PROFILE_UPDATED, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  useEffect(() => {
    if (beta2) return;

    const refresh = () => {
      void client.invalidateQueries({ queryKey: ["guest-collection"] });
    };
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [client]);

  const allCards = useMemo(
    () => [
      ...(catalog.data ?? []),
      ...(beta2 ? [] : CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard)),
    ],
    [catalog.data],
  );
  const owned = useMemo(() => profileCards(allCards, copies ?? []), [allCards, copies]);
  const albumCards = useMemo(
    () => [
      ...new Map(
        [...(catalog.data ?? []), ...(beta2 ? [] : CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard))].map(
          (card) => [card.id, card],
        ),
      ).values(),
    ],
    [catalog.data],
  );
  const byId = useMemo(() => new Map(owned.map((item) => [item.card.id, item])), [owned]);
  const ownedIds = useMemo(() => new Set((copies ?? []).map((copy) => copy.card_id)), [copies]);
  const subscriptionAvatarIds = useMemo(
    () => new Set(
      CUSTOM_TRANSCENDANCE_CARDS
        .filter(card => PLUS_AVATARS.some(
          avatar => avatar.cardId === card.id &&
            canUseSubscriptionAvatar(avatar.id, subscriptionTier)
        ))
        .map(card => card.id)
    ),
    [subscriptionTier],
  );
  const unlockedAvatarCards = useMemo(
    () =>
      allCards
        .filter((card) => card.rarity === "legendaire" || ownedIds.has(card.id) || subscriptionAvatarIds.has(card.id))
        .sort((a, b) => {
          const rank = (r: string) => (r === "transcendance" ? 3 : r === "mythique" ? 2 : r === "legendaire" ? 1 : 0);
          return rank(b.rarity) - rank(a.rarity) || (b.popularity ?? 0) - (a.popularity ?? 0);
        }),
    [allCards, ownedIds, subscriptionAvatarIds],
  );
  const lockedMythicCards = useMemo(
    () =>
      allCards
        .filter((card) => card.rarity === "mythique" && !ownedIds.has(card.id) && !subscriptionAvatarIds.has(card.id))
        .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)),
    [allCards, ownedIds, subscriptionAvatarIds],
  );
  const avatarById = useMemo(
    () =>
      new Map(
        unlockedAvatarCards.map((card) => [
          card.id,
          byId.get(card.id) ?? {
            card,
            copy: { card_id: card.id, transcended: false },
          },
        ]),
      ),
    [unlockedAvatarCards, byId],
  );
  const avatarIds = useMemo(() => new Set(unlockedAvatarCards.map((card) => card.id)), [unlockedAvatarCards]);
  const frameOptions = unlockedProfileFrames(appearanceLevel ?? 1, owned, copies ?? []);
  const series = [
    ...new Set(albumCards.flatMap((card) => (card.series?.trim() ? [card.series.trim()] : []))),
  ];
  const titles = beta2
    ? [
        ...profileTitles(
          appearanceLevel ?? 1,
          quests.state?.albums ?? [],
          secrets.state ?? { unlocked: [], claimed: [], recycled: 0 },
          series,
          false
        ),
        ...ADVENT_PROFILE_COSMETICS.filter(item => item.category === "title").map(item => ({
          name: item.id,
          unlocked: ownsAdventProfileCosmetic("title", item.id, adventOwned),
          requirement: `Cadeau du ${item.day} décembre 2026`,
        })),
        ...SUBSCRIPTION_TITLES.map(title => ({
          name: title.name,
          unlocked: false,
          requirement: "Abonnement indisponible pendant la bêta",
        })),
      ]
    : quests.state && secrets.state && level.level !== null
      ? [
          ...profileTitles(level.level, quests.state.albums, secrets.state, series, betaWelcome),
          ...SUBSCRIPTION_TITLES.map(title => ({
            name: title.name,
            unlocked: hasProfileTier(subscriptionTier, title.tier),
            requirement: title.tier === "premium" ? "Zenkai Premium" : "Zenkai Ultimate",
          })),
        ]
      : [];
  const allowedTitles = new Set(
    titles.filter((title) => title.unlocked).map((title) => title.name),
  );
  const dataError =
    catalog.isError ||
    (beta2
      ? online.isError || settings.isError || quests.error || secrets.error
      : local.isError || quests.error || secrets.error) ||
    level.error ||
    profileRewards.error;
  const loading =
    !ready || !catalog.data || !copies ||
    (beta2 ? !userId || !settings.data || !quests.state || !secrets.state : !quests.state || !secrets.state) ||
    level.level === null || !profileRewards.rewards;

  const showcaseCapacity =
    profileRewards.rewards?.showcaseCapacity ?? 8;

  const showcaseSlots = Array.from(
    { length: showcaseCapacity },
    (_, index) => draft?.showcaseCardIds[index] ?? null
  );

  function choose(id: string) {
    if (!draft || selector === null) return;
    if (
      typeof selector === "number" &&
      (selector < 0 || selector >= showcaseCapacity)
    ) return;
    if (selector === "avatar") setAvatarChoice(id);
    else {
      const slots: PlayerProfile["showcaseCardIds"] = Array.from(
      {
        length: Math.max(
          showcaseCapacity,
          draft.showcaseCardIds.length
        ),
      },
      (_, index) => draft.showcaseCardIds[index] ?? null
    );
      slots[selector] = id;
      setDraft({ ...draft, showcaseCardIds: slots });
    }
    setSelector(null);
  }
  function clearSlot(index: number) {
    if (!draft) return;
    if (index < 0 || index >= showcaseCapacity) return;

    const slots: PlayerProfile["showcaseCardIds"] = Array.from(
      {
        length: Math.max(
          showcaseCapacity,
          draft.showcaseCardIds.length
        ),
      },
      (_, index) => draft.showcaseCardIds[index] ?? null
    );
    slots[index] = null;
    setDraft({ ...draft, showcaseCardIds: slots });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || loading || dataError || saving || (userId && (usernameStatus.isLoading || usernameStatus.isError))) return;
    if (saveLock.current || (beta2 && !userId)) return;

    saveLock.current = true;
    setSaving(true);

    let claimed = false;
    try {
      const username = userId ? usernameStatus.username ?? newUsername.trim() : draft.username;
      const next: PlayerProfile = userId
        ? { ...draft, username, lockedUsername: { userId, username } }
        : { ...draft };

      const currentRewards = beta2
        ? profileRewards.rewards
        : readProfileRewards();

      if (!currentRewards) {
        throw new Error("Récompenses indisponibles.");
      }

      const unavailableSlots = next.showcaseCardIds
        .slice(currentRewards.showcaseCapacity)
        .filter(id => id !== null);

      const lostCustomBanner =
        next.customBanner !== undefined &&
        !currentRewards.unlockedCosmetics.includes(
          "banniere_personnalisable"
        );

      const removedSettings: string[] = [];

      if (unavailableSlots.length > 0) {
        removedSettings.push(
          `${unavailableSlots.length} emplacement(s) de vitrine occupé(s)`
        );
      }

      if (lostCustomBanner) {
        removedSettings.push(
          "les réglages de la bannière personnalisable"
        );
      }

      if (
        removedSettings.length > 0 &&
        !window.confirm(
          "Certaines récompenses ne sont plus disponibles. Retirer " +
          removedSettings.join(" et ") +
          " du profil ? Tes cartes restent dans ta collection."
        )
      ) return;

      if (lostCustomBanner) {
        delete next.customBanner;
      }

      if (next.equippedCosmetics) {
        const equipment = { ...next.equippedCosmetics };

        for (const category of [
          "frame", "aura", "crown", "banner",
        ] as const) {
          const id = equipment[category];

          if (id && !canEquipCosmetic(
            id,
            category,
            currentRewards.unlockedCosmetics
          )) {
            delete equipment[category];
          }
        }

        next.equippedCosmetics = equipment;
      }

      if (!frameOptions.has(next.avatarFrame)) {
        next.avatarFrame = "steel";
      }

      next.showcaseCardIds = Array.from(
        { length: currentRewards.showcaseCapacity },
        (_, index) => next.showcaseCardIds[index] ?? null
      );

      const chosenSubscriptionAvatar = avatarChoice && subscriptionAvatarIds.has(avatarChoice)
        ? PLUS_AVATARS.find(avatar => avatar.cardId === avatarChoice)
        : undefined;

      if (avatarChoice !== undefined) {
        if (!beta2 && plus.error) throw new Error("Abonnement indisponible.");
        if (!chosenSubscriptionAvatar) next.avatarCardId = avatarChoice;
      }

      const banner = BANNERS.find(item => item.id === next.banner);
      if (!banner || !hasProfileTier(subscriptionTier, banner.tier))
        next.banner = "solar";

      const title = SUBSCRIPTION_TITLES.find(item => item.name === next.equippedTitle);
      if (title && !hasProfileTier(subscriptionTier, title.tier))
        next.equippedTitle = "Novice Zenkai";

      if (subscriptionTier !== "ultimate")
        delete next.usernameColor;
      if (!allowedTitles.has(next.equippedTitle)) {
        next.equippedTitle = "Novice Zenkai";
      }

      const allowed = {
        ownedIds: new Set([...ownedIds, ...mangaById.keys()]),
        avatarIds,
        frames: frameOptions,
        titles: allowedTitles,
        subscriptionTier,
        ...currentRewards,
      };
      validatePlayerProfile(next, allowed);
      if (userId && !usernameStatus.serverUsername) {
        try {
          await claimPlayerUsername(userId, username);
        } catch (error) {
          await usernameStatus.refetch();
          throw error;
        }
        claimed = true;
        client.setQueryData(playerUsernameKey(userId), username);
      }
      if (beta2) {
        if (!userId) throw new Error("Connexion requise.");

        const saved = await saveBeta2Profile(userId, {
          bio: next.bio,
          avatarCardId: next.avatarCardId,
          avatarFrame: next.avatarFrame,
          showcaseCardIds: next.showcaseCardIds,
          equippedCosmetics: next.equippedCosmetics ?? {},
          customBanner: next.customBanner ?? null,
          equippedTitle: next.equippedTitle,
          banner: next.banner === "imperial" || next.banner === "cosmic" ? next.banner : "solar",
        });

        client.setQueryData(
          profileSettingsQuery(userId).queryKey,
          saved
        );

        void client.invalidateQueries({
          queryKey: gameQuery(userId).queryKey,
        });

        toast.success("Profil enregistré sur ton compte.");
        onSaved();
        return;
      }

      let authError: string | null = null;
      if (session && claimed) {
        try {
          const { error } = await supabase.auth.updateUser({ data: { username } });
          if (error) authError = error.message;
        } catch (reason) {
          authError = reason instanceof Error ? reason.message : "Erreur de connexion.";
        }
      }
      savePlayerProfile(next, {
        ...allowed,
        ...readProfileRewards(),
      });
      if (avatarChoice !== undefined) {
        if (chosenSubscriptionAvatar || plus.state?.avatar) {
          setPlus(userId, guest, { avatar: chosenSubscriptionAvatar?.id ?? null });
        }
        setAvatarChoice(undefined);
      }
      if (authError) {
        toast.error(`Pseudo définitif enregistré, mais synchronisation du compte impossible : ${authError}`);
        onSaved();
        return;
      }
      notifyGameSuccess(notificationScope(session?.user.id ?? null, guest), "systeme", "Profil local enregistré.");
      onSaved();
    } catch (reason) {
      toast.error(
        claimed
          ? `Pseudo définitif réservé, mais profil non enregistré : ${reason instanceof Error ? reason.message : "Erreur de stockage."}`
          : reason instanceof Error ? reason.message : "Enregistrement du profil impossible.",
      );
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  function resetProgress() {
    if (beta2 || userId) return;
    if (!window.confirm("Es-tu sûr de vouloir remettre tes cartes, tes Zen et ton niveau à zéro pour tester la Bêta depuis le début ? La progression locale partagée sur cet appareil sera aussi supprimée.")) return;
    try {
      resetGuestBetaProgress();
      window.location.reload();
    } catch (reason) {
      toast.error(reason instanceof Error ? `Réinitialisation locale impossible : ${reason.message}` : "Réinitialisation locale impossible.");
    }
  }

  if (profileError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {beta2
          ? "Profil serveur indisponible."
          : "Profil local indisponible. Vérifie le stockage de cet appareil."}
      </p>
    );
  if (dataError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {beta2
          ? "Collection ou progression serveur indisponible. Vérifie ta connexion."
          : "Collection ou progression indisponible. Vérifie le stockage et la connexion, puis réessaie."}
      </p>
    );
  if (!draft || loading || !copies || level.level === null)
    return <p className="text-sm text-muted-foreground">Chargement du profil…</p>;

  const activeSubscriptionAvatar = PLUS_AVATARS.find(
    item => item.id === plus.state?.avatar &&
      canUseSubscriptionAvatar(item.id, subscriptionTier)
  );
  const activeSubscriptionCardId = activeSubscriptionAvatar?.cardId;

  const selectedAvatarId = avatarChoice !== undefined
    ? avatarChoice
    : activeSubscriptionCardId ?? draft.avatarCardId;

  const avatar = (selectedAvatarId ? avatarById.get(selectedAvatarId) : undefined) ?? owned[0];
  const portrait = avatar ? profilePortrait(avatar) : null;
  const frame = frameOptions.has(draft.avatarFrame) ? draft.avatarFrame : "steel";
  function activeCosmetic(category: CosmeticCategory) {
    const id = draft?.equippedCosmetics?.[category];

    if (!id || !canEquipCosmetic(
      id,
      category,
      profileRewards.rewards?.unlockedCosmetics ?? []
    )) {
      return undefined;
    }

    return getProfileCosmetic(id);
  }

  const progressionFrame = activeCosmetic("frame");
  const progressionAura = activeCosmetic("aura");
  const progressionCrown = activeCosmetic("crown");
  const progressionBanner = activeCosmetic("banner");

  const customBanner =
    progressionBanner?.id === "banniere_personnalisable"
      ? draft.customBanner ?? DEFAULT_CUSTOM_BANNER
      : undefined;


  const missingAvatar = selectedAvatarId !== null && !avatarById.has(selectedAvatarId);
  const missingSlots = draft.showcaseCardIds.some((id) => id !== null && !byId.has(id) && !mangaById.has(id)
    && !(mangaEnabled && (manga.isPending || manga.isError) && mangaMetadata(id)));
  const missingCards = [...ownedIds].some((id) => !byId.has(id));
  const mythic = copies.filter((copy) => {
    const item = byId.get(copy.card_id);
    return (
      item &&
      !copy.transcended &&
      !copy.customTranscendance &&
      profileRarityRank({ card: item.card, copy }) === 1
    );
  }).length;
  const transcendance = copies.filter((copy) => {
    const item = byId.get(copy.card_id);
    return (
      copy.transcended ||
      copy.customTranscendance ||
      (item && profileRarityRank({ card: item.card, copy }) === 0)
    );
  }).length;
  const selectable = selector === "avatar" ? [...avatarById.values()] : owned;
  const filtered = selectable.filter((item) =>
    `${profilePortrait(item).name} ${item.card.series ?? ""}`
      .toLocaleLowerCase("fr")
      .includes(search.trim().toLocaleLowerCase("fr")),
  );
  const filteredManga = typeof selector === "number" ? ownedManga.filter(({ card }) =>
    `Manga ${card.name} ${card.series} ${card.subtitle} ${mangaChapterOf(card.id)}`
      .normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr")
      .includes(search.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr"))
  ) : [];
  const selectedBanner = BANNERS.find(item => item.id === draft.banner);
  const visibleBanner = selectedBanner && hasProfileTier(subscriptionTier, selectedBanner.tier)
    ? selectedBanner
    : BANNERS[0];
  const displayUsername = userId ? usernameStatus.username ?? "Choisir un pseudo" : draft.username;

  return (
    <>
    <form onSubmit={save} className="space-y-6 max-sm:space-y-4 max-sm:[&_input]:text-base max-sm:[&_select]:text-base max-sm:[&_select]:min-h-11">
      <section
        className={`rounded-2xl border border-amber-400/30 bg-gradient-to-br p-5 max-sm:p-3 ${progressionBanner
          ? `profile-progression-banner profile-banner-${progressionBanner.id}`
          : `${visibleBanner.className} ${visibleBanner.tier === "ultimate" ? "ultimate-profile-banner" : ""}`}`}
        style={customBanner ? {
          "--profile-banner-gradient": customBannerGradient(customBanner),
        } as CSSProperties : undefined}
      >
        {customBanner && (
          <span
            aria-hidden="true"
            className={`profile-banner-pattern profile-banner-pattern-${customBanner.pattern}`}
          />
        )}

        <div className="flex flex-col items-start gap-4 max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
          <div className={`profile-progression-avatar${progressionAura ? " profile-progression-avatar--aura" : ""}`}>
            {progressionAura && <ProfileAvatarAura auraId={progressionAura.id} />}

            {progressionCrown && (
              <Crown
                role="img"
                aria-label={progressionCrown.name}
                className={`profile-progression-crown profile-crown-${progressionCrown.id}`}
              />
            )}

          <div
            className={`profile-frame ${progressionFrame
              ? `profile-frame-progression profile-frame-${progressionFrame.id}`
              : `profile-frame-${frame}`}`}
            aria-label={progressionFrame?.name
              ?? `Cadre ${PROFILE_FRAMES.find((item) => item.id === frame)?.name}`}
          >
            <div className="profile-frame-image">
              <AvatarPortrait
                key={portrait?.src ?? "initial"}
                portrait={portrait}
                username={displayUsername}
              />
            </div>
            {!progressionFrame && frame === "rainbow" && (
              <Sparkles aria-hidden className="profile-frame-sparkle size-5" />
            )}
          </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-black text-amber-200 max-sm:break-words max-sm:text-lg"
              style={{ color: subscriptionTier === "ultimate"
                ? USERNAME_COLORS.find(item => item.id === draft.usernameColor)?.color
                : undefined }}>
              {displayUsername || "Joueur"}
            </p>
            <p className="mt-1 text-sm font-bold text-violet-200"
              style={beta2 && allowedTitles.has(draft.equippedTitle) ? { color: adventProfileCosmetic("title", draft.equippedTitle)?.color } : undefined}>
              {allowedTitles.has(draft.equippedTitle) ? draft.equippedTitle : "Titre indisponible"}
            </p>
            <p className="mt-2 text-sm text-white/75">
              {draft.bio || "Une nouvelle aventure commence."}
            </p>
            <p className="mt-2 text-xs text-white/60">
              {beta2 ? "Collection synchronisée avec ton compte" : "Collection locale sur cet appareil"}
            </p>
          </div>
          <Button
            type="button"
            variant="glass"
            className="w-full sm:ml-auto sm:w-auto"
            onClick={() => {
              setSearch("");
              setSelector("avatar");
            }}
          >
            Changer d'avatar
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3"
          onClick={() => setAvatarChoice(null)}
        >
          Avatar automatique
        </Button>
        {missingAvatar && (
          <p role="alert" className="mt-2 text-xs text-amber-300">
            Cet avatar n'est plus dans le catalogue. Choisis un avatar disponible ou le mode
            automatique avant d'enregistrer.
          </p>
        )}
        {!frameOptions.has(draft.avatarFrame) && (
          <p role="alert" className="mt-2 text-xs text-amber-300">
            Le cadre enregistré n'est pas disponible pour cette collection. Choisis un cadre
            débloqué.
          </p>
        )}
      </section>

      <section aria-label="Personnalisation du profil" className="space-y-4 rounded-2xl border border-violet-400/20 bg-violet-950/20 p-4 max-sm:p-3">
        <h3 className="flex items-center gap-2 text-lg font-bold text-violet-200">
          <Sparkles aria-hidden className="size-5" /> Personnalisation du profil
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-2 text-sm font-semibold">
            Pseudo
            <Input
              aria-label="Pseudo"
              maxLength={30}
              required
              disabled={!!userId && (!!usernameStatus.username || usernameStatus.isLoading || usernameStatus.isError || saving)}
              value={userId ? usernameStatus.username ?? newUsername : draft.username}
              onChange={(event) => userId ? setNewUsername(event.target.value) : setDraft({ ...draft, username: event.target.value })}
            />
            {userId && (usernameStatus.username ? (
              <span className="block text-xs text-amber-300">🔒 Pseudo définitif</span>
            ) : !usernameStatus.isLoading && !usernameStatus.isError ? (
              <span className="block text-xs text-amber-300">Attention : ton pseudo est définitif et ne pourra plus être modifié après validation</span>
            ) : null)}
          </label>
          {userId && usernameStatus.isError && <p role="alert" className="text-sm text-destructive">Impossible de vérifier ton pseudo définitif. <button type="button" className="underline" onClick={() => { void usernameStatus.refetch(); }}>Réessayer</button></p>}
          <label className="space-y-2 text-sm font-semibold">
            Bio
            <Input
              aria-label="Bio"
              maxLength={160}
              value={draft.bio}
              onChange={(event) => setDraft({ ...draft, bio: event.target.value })}
              placeholder="Chasseur de cartes Transcendance…"
            />
          </label>
          <label className="space-y-2 text-sm font-semibold">
            Titre équipé
            <select
              aria-label="Titre équipé"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={draft.equippedTitle}
              onChange={(event) => setDraft({ ...draft, equippedTitle: event.target.value })}
            >
              {!titles.some((title) => title.name === draft.equippedTitle) && (
                <option value={draft.equippedTitle} disabled>
                  {draft.equippedTitle} · indisponible
                </option>
              )}
              {titles.map((title) => (
                <option key={title.name} value={title.name} disabled={!title.unlocked}>
                  {title.name}
                  {!title.unlocked ? ` · Verrouillé (${title.requirement})` : ""}
                </option>
              ))}
            </select>
          </label>
          {subscriptionTier === "ultimate" && (
            <label className="space-y-2 text-sm font-semibold">
              Couleur du pseudo · Ultimate
              <select
                aria-label="Couleur du pseudo"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={draft.usernameColor ?? ""}
                onChange={event => setDraft({
                  ...draft,
                  usernameColor: USERNAME_COLORS.find(item => item.id === event.target.value)?.id,
                })}
              >
                <option value="">Couleur par défaut</option>
                {USERNAME_COLORS.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>



        <ProfileCosmeticSelector
          includeAdvent={beta2}
          unlocked={profileRewards.rewards?.unlockedCosmetics ?? []}
          equipped={draft.equippedCosmetics ?? {}}
          classicChoices={{
            frame: {
              value: frame,
              options: PROFILE_FRAMES.map(item => ({
                id: item.id, name: item.name, unlocked: frameOptions.has(item.id), requirement: item.requirement,
              })),
            },
            banner: {
              value: visibleBanner.id,
              options: BANNERS.map(item => ({
                id: item.id, name: item.name, unlocked: hasProfileTier(subscriptionTier, item.tier),
                requirement: beta2 ? "Abonnement indisponible pendant la bêta" : `Zenkai ${item.tier}`,
              })),
            },
          }}
          onClassicChange={(category, id, equippedCosmetics) => {
            if (category === "frame") {
              const selected = PROFILE_FRAMES.find(item => item.id === id);
              if (selected && frameOptions.has(selected.id)) {
                setDraft(previous => previous ? { ...previous, avatarFrame: selected.id, equippedCosmetics } : previous);
              }
            } else {
              const selected = BANNERS.find(item => item.id === id);
              if (selected && hasProfileTier(subscriptionTier, selected.tier)) {
                setDraft(previous => previous ? { ...previous, banner: selected.id, equippedCosmetics } : previous);
              }
            }
          }}
          onChange={equippedCosmetics =>
            setDraft(previous => previous ? { ...previous, equippedCosmetics } : previous)
          }
        />

        {customBanner && (
          <ProfileBannerEditor
            value={customBanner}
            onChange={value =>
              setDraft({ ...draft, customBanner: value })
            }
          />
        )}
      </section>

      {(
        Object.entries(draft.equippedCosmetics ?? {}).some(
          ([category, id]) => id !== undefined &&
            !canEquipCosmetic(
              id,
              category as CosmeticCategory,
              profileRewards.rewards?.unlockedCosmetics ?? []
            )
        ) ||
        draft.showcaseCardIds.length > showcaseCapacity ||
        (
          draft.customBanner !== undefined &&
          !(profileRewards.rewards?.unlockedCosmetics ?? [])
            .includes("banniere_personnalisable")
        )
      ) && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-3 text-sm text-amber-200"
        >
          Certaines récompenses de progression ne sont plus disponibles.
          Ton profil sera adapté lors de son enregistrement.
          Une confirmation sera demandée avant de retirer des cartes
          exposées ou des réglages de personnalisation.
          Ta collection ne sera pas supprimée.
        </div>
      )}

      <section className="space-y-3">
        <div>
          <h3 className="text-lg font-bold text-amber-200">
            Vitrine de Collection · Mes {showcaseCapacity} Cartes Favorites
          </h3>
          <p className="text-xs text-muted-foreground">
            Choisis des cartes de ta collection active.
          </p>
          <p className="mt-1 text-xs font-semibold text-violet-300">
            {showcaseCapacity} / 12 emplacements disponibles
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Extensions aux niveaux 45, 90, 210 et 315.
          </p>
        </div>
        {mangaEnabled && manga.isError && (
          <p role="alert" className="text-xs text-amber-300">Planches Manga indisponibles. <button type="button" className="underline" onClick={() => void manga.refetch()}>Réessayer les Manga</button></p>
        )}
        {mangaEnabled && manga.isPending && <p role="status" className="text-xs text-muted-foreground">Chargement des planches Manga…</p>}
        {missingSlots && (
          <p role="alert" className="text-xs text-amber-300">
            Certaines cartes ne sont plus disponibles. Retire-les ou remplace-les avant
            d'enregistrer.
          </p>
        )}
        {missingCards && (
          <p role="alert" className="text-xs text-amber-300">
            Certaines cartes possédées manquent du catalogue chargé et ne peuvent pas être
            sélectionnées.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {showcaseSlots.map((id, index) => {
            const item = id ? byId.get(id) : undefined;
            const mangaItem = id ? mangaById.get(id) : undefined;
            return (
              <div key={index} className="min-w-0 space-y-2">
                {mangaItem ? (
                  <MangaCardView card={mangaItem.card} serial={mangaItem.serial} zoomable collectionGrid />
                ) : item ? (
                  <AnimeCard
                    card={item.card}
                    transcended={item.copy.transcended}
                    customTranscendance={item.copy.customTranscendance}
                  />
                ) : (
                  <div className="grid aspect-[2/3] place-items-center rounded-xl border border-dashed border-amber-400/30 bg-violet-950/20 p-3 text-center text-xs text-muted-foreground">
                    {id ? "Carte indisponible" : "Emplacement libre"}
                  </div>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="glass"
                  className="h-auto min-h-11 w-full whitespace-normal px-1 text-center"
                  onClick={() => {
                    setSearch("");
                    setSelector(index);
                  }}
                >
                  Modifier emplacement {index + 1}
                </Button>
                {id && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="w-full"
                    onClick={() => clearSlot(index)}
                  >
                    Retirer carte {index + 1}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {showcaseCapacity < 12 && (
        <section
          aria-label="Extensions de vitrine"
          className="rounded-2xl border border-violet-400/20 bg-violet-950/20 p-3"
        >
          <h3 className="mb-3 text-sm font-bold text-violet-200">
            Extensions de Vitrine
          </h3>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[45, 90, 210, 315].map((requiredLevel, index) => {
              const slot = 9 + index;
              const unlocked = showcaseCapacity >= slot;

              return (
                <div
                  key={slot}
                  className={`rounded-lg border p-3 text-center ${
                    unlocked
                      ? "border-emerald-400/30 bg-emerald-950/20"
                      : "border-white/10 bg-white/5"
                  }`}
                >
                  {unlocked ? (
                    <Sparkles className="mx-auto mb-2 size-5 text-emerald-400" />
                  ) : (
                    <Lock className="mx-auto mb-2 size-5 text-muted-foreground" />
                  )}

                  <p className="text-xs font-bold">
                    Emplacement {slot}
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    {unlocked
                      ? "Débloqué"
                      : `Niveau ${requiredLevel}`}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-amber-400/20 bg-violet-950/20 p-4 max-sm:p-3">
        <h3 className="mb-3 font-bold text-amber-200">Statistiques du joueur</h3>
        <LocalLevel />
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm max-sm:mt-3 max-sm:gap-2 sm:grid-cols-4">
          <p>
            <strong>{ownedIds.size}</strong>
            <span className="block text-xs text-muted-foreground">Cartes uniques</span>
          </p>
          <p>
            <strong>{mythic}</strong>
            <span className="block text-xs text-muted-foreground">Copies Mythiques</span>
          </p>
          <p>
            <strong>{transcendance}</strong>
            <span className="block text-xs text-muted-foreground">Copies Transcendance</span>
          </p>
          <p>
            <strong>{completedAlbumCount(albumCards, ownedIds)}</strong>
            <span className="block text-xs text-muted-foreground">Albums complétés</span>
          </p>
        </div>
      </section>
      <div className="flex justify-end max-sm:[&>button]:min-h-12 max-sm:[&>button]:w-full">
        <Button type="submit" variant="hero" disabled={saving || (!!userId && (usernameStatus.isLoading || usernameStatus.isError))}>
          {saving ? "Enregistrement…" : "Enregistrer le profil"}
        </Button>
      </div>
      <div className="text-center">
        <Button type="button" variant="ghost" size="sm" className="h-auto whitespace-normal text-muted-foreground" disabled={!!userId || betaEnded()} onClick={resetProgress}>
          Réinitialiser ma progression Bêta (repartir de 0)
        </Button>
        {userId && <p className="mt-1 text-xs text-muted-foreground">La réinitialisation des comptes connectés nécessite une prise en charge sécurisée côté serveur.</p>}
      </div>

      <Dialog
        open={selector !== null}
        onOpenChange={(open) => {
          if (!open) setSelector(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto border-amber-400/30 bg-slate-950 max-sm:w-[96vw] max-sm:gap-3 max-sm:rounded-2xl max-sm:p-3">
          <DialogHeader>
            <DialogTitle>
              {selector === "avatar" ? "Choisir un avatar" : "Choisir une carte pour la vitrine"}
            </DialogTitle>
            <DialogDescription>
              {selector === "avatar"
                ? beta2
                  ? "Les avatars Légendaires sont accessibles à tous. Les autres avatars se débloquent en possédant leurs cartes."
                  : "Les avatars Légendaires sont accessibles à tous. Débloque les Mythiques en booster et les avatars Transcendance avec ton abonnement !"
                : "Choisis des cartes possédées dans ta collection."}
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Rechercher une carte ou série"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher une carte ou une série…"
          />
          {selector === "avatar" && lockedMythicCards.length > 0 && (
            <p className="text-xs font-medium text-rose-300">
              {unlockedAvatarCards.length} avatars débloqués • {lockedMythicCards.length} avatars Mythiques à débloquer en booster
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {filteredManga.map(({ card, serial }) => (
              <button key={card.id} type="button" onClick={() => choose(card.id)}
                className="flex min-w-0 items-center gap-2 rounded-lg border border-violet-400/40 bg-violet-950/30 p-2 text-left hover:border-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400">
                <img loading="lazy" decoding="async" src={mangaImage(card.id)} alt="" className="h-14 w-10 shrink-0 rounded object-contain" />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold break-words">{card.name}</span>
                  <span className="block text-[10px] text-violet-300">Manga · {card.series}</span>
                  <span className="block text-[10px] text-muted-foreground">{serial !== null && mangaSerialLabel(serial, card.supplyLimit)}</span>
                </span>
              </button>
            ))}
            {filtered.map((item) => {
              const image = profilePortrait(item);
              return (
                <button
                  key={item.card.id}
                  type="button"
                  onClick={() => choose(item.card.id)}
                  className="flex min-w-0 items-center gap-2 rounded-lg border border-violet-400/30 bg-violet-950/30 p-2 text-left hover:border-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  {image.src ? (
                    <img loading="lazy" decoding="async"
                      src={image.src}
                      alt=""
                      className="h-14 w-10 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="grid h-14 w-10 shrink-0 place-items-center rounded bg-white/10">
                      {image.name.charAt(0)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold max-sm:whitespace-normal max-sm:break-words">{image.name}</span>
                    <span className="block truncate text-[10px] text-muted-foreground max-sm:whitespace-normal">
                      {selector === "avatar" && subscriptionAvatarIds.has(item.card.id)
                        ? "✦ Transcendance · Abonnement"
                        : item.card.series ?? "Série inconnue"}
                    </span>
                  </span>
                </button>
              );
            })}
            {selector === "avatar" &&
              lockedMythicCards
                .filter((card) =>
                  `${card.name} ${card.series ?? ""}`
                    .toLocaleLowerCase("fr")
                    .includes(search.trim().toLocaleLowerCase("fr")),
                )
                .map((card) => {
                  const image = profilePortrait({ card, copy: { card_id: card.id, transcended: false } });
                  return (
                    <div
                      key={`locked-${card.id}`}
                      title="Droppe cette carte Mythique pour débloquer son avatar"
                      className="flex min-w-0 cursor-not-allowed items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-950/15 p-2 text-left opacity-55"
                    >
                      {image.src ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          src={image.src}
                          alt={card.name}
                          className="size-10 shrink-0 rounded-md object-cover grayscale"
                        />
                      ) : (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-rose-950/40 text-xs font-bold text-rose-200">
                          🔒
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-rose-100">{card.name}</span>
                        <span className="block truncate text-[11px] text-rose-300/80">🔒 Mythique • À dropper</span>
                      </span>
                    </div>
                  );
                })}
          </div>
          {!filtered.length && !filteredManga.length && (
            <p className="text-sm text-muted-foreground">
              {owned.length
                ? "Aucune carte ne correspond à la recherche."
                : "Aucune carte possédée dans cette collection."}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </form>
    {beta2 && userId && catalog.data && <Wishlist key={userId} userId={userId} catalog={catalog.data} />}
    {beta2 && <Beta2AccountSettings />}
    </>
  );
}

function AvatarPortrait({
  portrait,
  username,
}: {
  portrait: { src: string | null | undefined; name: string } | null;
  username: string;
}) {
  const [failed, setFailed] = useState(false);
  return portrait?.src && !failed ? (
    <img loading="lazy" decoding="async" src={portrait.src} alt={`Avatar ${portrait.name}`} onError={() => setFailed(true)} />
  ) : (
    <span>{username.trim().charAt(0).toLocaleUpperCase("fr") || "J"}</span>
  );
}
