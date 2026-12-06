import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { customBannerSchema } from "./profile-banner";
import {
  PROFILE_COSMETICS,
  canEquipCosmetic,
  getShowcaseCapacity,
  type CosmeticCategory,
} from "./profile-cosmetics";
import { PROFILE_BANNERS, SUBSCRIPTION_TITLES, hasProfileTier } from "./subscription-profile";
import type { SubscriptionTier } from "./subscription-tiers";
import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { cardArt, cardIdentity, isTranscendanceCatalogCard, rarityRank, type Card } from "./cards";
import { MILESTONES } from "./economy";
import { SECRET_QUESTS, type SecretQuestState } from "./quests";

export const PLAYER_PROFILE_KEY = "zenkai_player_profile";
export const PLAYER_PROFILE_UPDATED = "zenkai:player-profile-updated";

const showcaseSlot = z.string().min(1).nullable();

const cosmeticIds = PROFILE_COSMETICS.map(item => item.id);

const cosmeticIdSchema = z.custom<
  (typeof PROFILE_COSMETICS)[number]["id"]
>(value =>
  typeof value === "string" &&
  cosmeticIds.some(id => id === value)
);

const equippedCosmeticsSchema = z.object({
  frame: cosmeticIdSchema.optional(),
  aura: cosmeticIdSchema.optional(),
  crown: cosmeticIdSchema.optional(),
  banner: cosmeticIdSchema.optional(),
}).strict();

const profileSchema = z
  .object({
    username: z.string().trim().min(1).max(30),
    lockedUsername: z.object({ userId: z.string().min(1), username: z.string().trim().min(1).max(30) }).optional(),
    bio: z.string().max(160),
    avatarCardId: z.string().min(1).nullable(),
    avatarFrame: z.enum(["steel", "solar", "imperial", "rainbow"]),
    equippedTitle: z.string().min(1).max(200),
    showcaseCardIds: z.array(showcaseSlot).min(8).max(12),
    equippedCosmetics: equippedCosmeticsSchema.optional(),
    customBanner: customBannerSchema.optional(),
    banner: z.enum(["solar", "imperial", "cosmic", "premium-aura", "premium-nebula", "ultimate-celestial", "ultimate-eclipse"]),
    usernameColor: z.enum(["gold", "violet", "blue", "rose", "emerald", "white"]).optional(),
  })
  .strict();
const legacyProfileSchema = profileSchema.extend({
  showcaseCardIds: z.tuple([showcaseSlot, showcaseSlot, showcaseSlot, showcaseSlot]),
});

export type PlayerProfile = z.infer<typeof profileSchema>;
export type ProfileCopy = {
  card_id: string;
  transcended: boolean;
  customTranscendance?: boolean | undefined;
};
export type ProfileCard = { card: Card; copy: ProfileCopy };
export type ProfileFrame = PlayerProfile["avatarFrame"];

export const PROFILE_FRAMES: { id: ProfileFrame; name: string; requirement: string }[] = [
  { id: "steel", name: "Classique · Acier", requirement: "Disponible dès le départ" },
  { id: "solar", name: "Or Solaire", requirement: "Niveau local 2" },
  { id: "imperial", name: "Violet Impérial", requirement: "Niveau local 4" },
  {
    id: "rainbow",
    name: "Arc-en-Ciel Transcendance",
    requirement: "Posséder une carte Transcendance",
  },
];

export const DEFAULT_PLAYER_PROFILE: PlayerProfile = {
  username: "Joueur",
  bio: "",
  avatarCardId: null,
  avatarFrame: "steel",
  equippedTitle: "Novice Zenkai",
  showcaseCardIds: [null, null, null, null, null, null, null, null],
  banner: "solar",
};

export function getPlayerProfile(): PlayerProfile {
  const raw = window.localStorage.getItem(PLAYER_PROFILE_KEY);
  if (raw === null)
    return {
      ...DEFAULT_PLAYER_PROFILE,
      showcaseCardIds: [...DEFAULT_PLAYER_PROFILE.showcaseCardIds],
    };
  const stored: unknown = JSON.parse(raw);
  const parsed = profileSchema.safeParse(stored);
  if (parsed.success) return parsed.data;
  const legacy = legacyProfileSchema.safeParse(stored);
  if (!legacy.success) throw new Error("Profil local invalide.");
  const migrated: PlayerProfile = {
    ...legacy.data,
    showcaseCardIds: [...legacy.data.showcaseCardIds, null, null, null, null],
  };
  window.localStorage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(migrated));
  window.dispatchEvent(new Event(PLAYER_PROFILE_UPDATED));
  return migrated;
}

export function getCustomPlayerUsername() {
  if (window.localStorage.getItem(PLAYER_PROFILE_KEY) === null) return null;
  return getPlayerProfile().username;
}

// The Lovable-generated types do not yet include this table.
type UsernameDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      player_usernames: {
        Row: { user_id: string; username: string; locked: boolean };
        Insert: { user_id: string; username: string; locked: boolean };
        Update: never;
        Relationships: [];
      };
    };
  };
};

const usernameClient = supabase as SupabaseClient<UsernameDatabase>;
export const playerUsernameKey = (userId: string) => ["player-username", userId] as const;
export const playerUsernameQuery = (userId: string) => queryOptions({
  queryKey: playerUsernameKey(userId),
  queryFn: async () => {
    const { data, error } = await (
      import.meta.env.MODE === "beta2"
        ? getBeta2Client().from("player_usernames").select("username").eq("user_id", userId).maybeSingle()
        : usernameClient.from("player_usernames").select("username").eq("user_id", userId).maybeSingle()
    );
    if (error) throw error;
    return data ? z.string().trim().min(1).max(30).parse(data.username) : null;
  },
  staleTime: 60_000,
  retry: false,
});

export async function claimPlayerUsername(userId: string, username: string) {
  const { error } = await (
    import.meta.env.MODE === "beta2"
      ? getBeta2Client().from("player_usernames").insert({ user_id: userId, username, locked: true })
      : usernameClient.from("player_usernames").insert({ user_id: userId, username, locked: true })
  );
  if (error) {
    if (error.code === "23505") throw new Error("Ce pseudo est déjà pris ou un pseudo est déjà attribué à ce compte.");
    throw new Error(`Impossible de réserver le pseudo : ${error.message}`);
  }
}

export function validatePlayerProfile(
  profile: PlayerProfile,
  allowed: {
    ownedIds: ReadonlySet<string>;
    avatarIds: ReadonlySet<string>;
    frames: ReadonlySet<ProfileFrame>;
    titles: ReadonlySet<string>;
    subscriptionTier?: SubscriptionTier;
    unlockedCosmetics?: readonly string[];
    extraShowcaseSlots?: number;

  },
) {
  const parsed = profileSchema.safeParse(profile);
  if (!parsed.success)
    throw new Error("Vérifie le pseudo (1 à 30 caractères) et la bio (160 caractères maximum).");
  const value = parsed.data;

  for (const [category, id] of Object.entries(
    value.equippedCosmetics ?? {}
  )) {
    if (
      id !== undefined &&
      !canEquipCosmetic(
        id,
        category as CosmeticCategory,
        allowed.unlockedCosmetics ?? []
      )
    ) {
      throw new Error(
        "Ce cosmetique de progression n'est pas debloque."
      );
    }
  }

  if (
    value.customBanner !== undefined &&
    !(allowed.unlockedCosmetics ?? []).includes(
      "banniere_personnalisable"
    )
  ) {
    throw new Error(
      "La banniere personnalisable n'est pas debloquee."
    );
  }

  const capacity = getShowcaseCapacity(
    allowed.extraShowcaseSlots ?? 0
  );

  if (value.showcaseCardIds.length > capacity) {
    throw new Error(
      "Ces emplacements de vitrine ne sont pas debloques."
    );
  }

  if (value.avatarCardId && !allowed.avatarIds.has(value.avatarCardId))
    throw new Error("L'avatar choisi n'est plus dans le catalogue.");
  if (value.showcaseCardIds.some((id) => id !== null && !allowed.ownedIds.has(id)))
    throw new Error("Une carte de la vitrine n'est plus dans cette collection.");
  if (!allowed.frames.has(value.avatarFrame)) throw new Error("Ce cadre n'est pas débloqué.");
  if (!allowed.titles.has(value.equippedTitle)) throw new Error("Ce titre n'est pas débloqué.");
  const tier = allowed.subscriptionTier ?? "free";
  const banner = PROFILE_BANNERS.find(item => item.id === value.banner);
  const title = SUBSCRIPTION_TITLES.find(item => item.name === value.equippedTitle);

  if (!banner || !hasProfileTier(tier, banner.tier))
    throw new Error("Cette bannière nécessite un abonnement supérieur.");

  if (title && !hasProfileTier(tier, title.tier))
    throw new Error("Ce titre nécessite un abonnement supérieur.");

  if (value.usernameColor && tier !== "ultimate")
    throw new Error("La couleur du pseudo est réservée à Ultimate.");

  return value;
}

export function savePlayerProfile(
  profile: PlayerProfile,
  allowed: Parameters<typeof validatePlayerProfile>[1],
) {
  const value = validatePlayerProfile(profile, allowed);
  window.localStorage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(value));
  window.dispatchEvent(new Event(PLAYER_PROFILE_UPDATED));
}

export function profileCards(
  cards: readonly Card[],
  copies: readonly ProfileCopy[],
): ProfileCard[] {
  const catalog = new Map(cards.map((card) => [card.id, card]));
  const result = new Map<string, ProfileCard>();
  for (const copy of copies) {
    const card = catalog.get(copy.card_id);
    if (!card) continue;
    const previous = result.get(card.id);
    if (
      !previous ||
      (!(previous.copy.transcended || previous.copy.customTranscendance) &&
        (copy.transcended || copy.customTranscendance))
    ) {
      result.set(card.id, { card, copy });
    }
  }
  return [...result.values()].sort(
    (a, b) =>
      profileRarityRank(a) - profileRarityRank(b) || a.card.name.localeCompare(b.card.name, "fr"),
  );
}

export function profileRarityRank(item: ProfileCard) {
  return rarityRank(
    item.copy.transcended || item.copy.customTranscendance || isTranscendanceCatalogCard(item.card)
      ? "transcendance"
      : item.card.rarity,
  );
}

export function profilePortrait(item: ProfileCard) {
  return {
    src: cardArt(item.card, item.copy.transcended),
    name: cardIdentity(item.card, item.copy.transcended).name,
  };
}

export function unlockedProfileFrames(
  level: number,
  cards: readonly ProfileCard[],
  copies: readonly ProfileCopy[],
): Set<ProfileFrame> {
  const frames = new Set<ProfileFrame>(["steel"]);
  if (level >= 2) frames.add("solar");
  if (level >= 4) frames.add("imperial");
  if (
    copies.some((copy) => copy.transcended || copy.customTranscendance) ||
    cards.some((item) => profileRarityRank(item) === 0)
  )
    frames.add("rainbow");
  return frames;
}

export function profileTitles(
  level: number,
  albums: readonly string[],
  secrets: SecretQuestState,
  series: readonly string[],
  betaWelcomeClaimed = false,
) {
  const titles = [
    { name: "Novice Zenkai", unlocked: true, requirement: "Disponible dès le départ" },
    { name: "Collectionneur", unlocked: true, requirement: "Disponible dès le départ" },
    { name: "Pionnier Bêta", unlocked: betaWelcomeClaimed, requirement: "Pack de bienvenue bêta" },
    ...MILESTONES.map(([required, name]) => ({
      name,
      unlocked: level >= required,
      requirement: `Niveau local ${required}`,
    })),
    ...SECRET_QUESTS.flatMap((quest) =>
      "title" in quest
        ? [
            {
              name: quest.title,
              unlocked: secrets.claimed.includes(quest.id),
              requirement: "Succès secret",
            },
          ]
        : [],
    ),
    ...[...new Set([...series, ...albums])]
      .sort((a, b) => a.localeCompare(b, "fr"))
      .map((name) => ({
        name: `Maître ${name}`,
        unlocked: albums.includes(name),
        requirement: "Récompense d'album réclamée",
      })),
  ];
  return titles.filter(
    (title, index) => titles.findIndex((other) => other.name === title.name) === index,
  );
}

export function completedAlbumCount(cards: readonly Card[], ownedIds: ReadonlySet<string>) {
  const groups = new Map<string, Set<string>>();
  for (const card of cards) {
    const series = card.series?.trim();
    if (!series) continue;
    const ids = groups.get(series) ?? new Set<string>();
    ids.add(card.id);
    groups.set(series, ids);
  }
  return [...groups.values()].filter((ids) => [...ids].every((id) => ownedIds.has(id))).length;
}
