import { SUBSCRIPTIONS_ENABLED } from "./subscription-policy";
import { isEventExclusiveCardId } from "./event-card-policy";
import type { OpeningXpBreakdown } from "./xp-rewards";
import { MAX_LEVEL } from "./economy";
import type { RewardBooster } from "./level-rewards";
import { canUseSubscriptionAvatar } from "./subscription-avatars";
import { FREE_STOCK_CAP, isSubscriptionStockCap, getSubscriptionStockCap } from "./subscription-tiers";
import { SUBSCRIPTION_TIERS, resolveSubscriptionTier, resolveWelcomeZen, type SubscriptionTier } from "./subscription-tiers";

import {
   getCardRecycleValue,
  PITY_LIMIT,
  isLegacyDemonSlayerTranscendanceCardId,
  isTranscendanceCatalogCard,
  type Card,
  type CatalogRarity,
  type PulledCard,
} from "./cards";
import { GUEST_ZEN_KEY, INITIAL_ZEN } from "./shards";
import { addXp, levelProgress } from "./level";
import {
  readSecretQuests,
  withBoosterOpen,
  withMythicSealDiscovery,
  withSecretDraw,
  withQuestActivity,
} from "./quests";

export type GuestOwnedRow = {
  id: string;
  card_id: string;
  obtained_at: string;
  transcended: boolean;
  awaken_attempted: boolean;
  customTranscendance?: boolean | undefined;
};

export const GUEST_COLLECTION_KEY = "zenkai_guest_collection";
export const PLAYER_XP_KEY = "zenkai_player_xp";
export const MARKET_AUCTIONS_KEY = "zenkai_market_auctions";
export type GuestPlus = {
  active: boolean;
  avatar: string | null;
  welcomeClaimed: boolean;
  tier?: SubscriptionTier;
  welcomeZenClaimed?: number;
};
export type GuestBoosterStock = {
  capacity?: number;
  count: number;
  updatedAt: number;
};

export type GuestLevelRewards = {
  lastRewardedLevel: number;
  boosters: Partial<Record<RewardBooster, number>>;
  cosmetics: string[];
  showcaseSlots: number;
};

export type GuestState = {
  levelRewards?: GuestLevelRewards;
  rows: GuestOwnedRow[];
  zen: number;
  xp: number;
  plus: GuestPlus;
  market?: unknown;
  quests?: unknown;
  secrets?: unknown;
  betaWelcomeClaimed?: boolean;
    boosterStock?: GuestBoosterStock;
  pityByAccount?: Record<string, number>;
};
const DEFAULT_PLUS: GuestPlus = { active: false, avatar: null, welcomeClaimed: false };

function isGuestLevelRewards(value: unknown): value is GuestLevelRewards {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const data = value as GuestLevelRewards;

  const validBoosters = [
    "classique", "rare", "epique", "legendaire",
    "sceau_mythique", "divin_1", "divin_2",
    "divin_3", "divin_ultime",
  ];

  return (
    Number.isSafeInteger(data.lastRewardedLevel) &&
    data.lastRewardedLevel >= 1 &&
    data.lastRewardedLevel <= MAX_LEVEL &&
    !!data.boosters &&
    typeof data.boosters === "object" &&
    !Array.isArray(data.boosters) &&
    Object.entries(data.boosters).every(([key, count]) =>
      validBoosters.includes(key) &&
      Number.isSafeInteger(count) &&
      count >= 0
    ) &&
    Array.isArray(data.cosmetics) &&
    data.cosmetics.every((id) => typeof id === "string" && id.length > 0) &&
    Number.isSafeInteger(data.showcaseSlots) &&
    data.showcaseSlots >= 0 &&
    data.showcaseSlots <= 4
  );
}

function isValidPity(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= PITY_LIMIT
  );
}


function isPityByAccount(
  value: unknown
): value is Record<string, number> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  return Object.entries(value).every(
    ([account, counter]) =>
      account.trim().length > 0 &&
      isValidPity(counter)
  );
}

function isBoosterStock(value: unknown): value is GuestBoosterStock {
  if (!value || typeof value !== "object") return false;

  const stock = value as Record<string, unknown>;

  return (
    typeof stock["count"] === "number" &&
    Number.isInteger(stock["count"]) &&
    stock["count"] >= 0 &&
    stock["count"] <= (stock["capacity"] === undefined ? 15 : 30) &&
    (stock["capacity"] === undefined || isSubscriptionStockCap(stock["capacity"])) &&
    typeof stock["updatedAt"] === "number" &&
    Number.isSafeInteger(stock["updatedAt"]) &&
    stock["updatedAt"] > 0
  );
}


function isRow(value: unknown): value is GuestOwnedRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row["id"] === "string" &&
    typeof row["card_id"] === "string" &&
    typeof row["obtained_at"] === "string" &&
    Number.isFinite(Date.parse(row["obtained_at"])) &&
    typeof row["transcended"] === "boolean" &&
    typeof row["awaken_attempted"] === "boolean" &&
    (row["customTranscendance"] === undefined || typeof row["customTranscendance"] === "boolean")
  );
}

function readLegacyBoosterStock(): GuestBoosterStock {
  const raw = window.localStorage.getItem(
    "zenkai_beta_boosters_v1"
  );

  if (raw === null) {
    return {
      count: 15,
      updatedAt: Date.now(),
    };
  }

  const parsed: unknown = JSON.parse(raw);

  if (!isBoosterStock(parsed)) {
    throw new Error("Ancien stock de boosters invalide.");
  }

  return parsed;
}


function readState(): GuestState {
  if (typeof window === "undefined") return { rows: [], zen: INITIAL_ZEN, xp: 0, plus: DEFAULT_PLUS };
  const raw = window.localStorage.getItem(GUEST_COLLECTION_KEY);
  const legacyZen = window.localStorage.getItem(GUEST_ZEN_KEY);
  const parsed: unknown = raw === null ? [] : JSON.parse(raw);
  const state = Array.isArray(parsed)
    ? { rows: parsed, zen: legacyZen === null ? INITIAL_ZEN : Number(legacyZen) }
    : parsed;
  if (!state || typeof state !== "object") throw new Error("Stockage invité invalide.");
  const candidate = state as Record<string, unknown>;
  const rows = candidate["rows"];
  const zen = candidate["zen"];
  const legacyXp = window.localStorage.getItem(PLAYER_XP_KEY);
  const xp = candidate["xp"] ?? (legacyXp === null ? 0 : Number(legacyXp));
    const plus = candidate["plus"] ?? DEFAULT_PLUS;

    const pityByAccount = candidate["pityByAccount"];

  if (pityByAccount !== undefined && !isPityByAccount(pityByAccount)) {
    throw new Error("Compteurs Mythiques locaux invalides.");
  }

  const levelRewards = candidate["levelRewards"];

  if (levelRewards !== undefined && !isGuestLevelRewards(levelRewards)) {
    throw new Error("Recompenses de niveau invalides.");
  }

  const boosterStock = candidate["boosterStock"];

  if (boosterStock !== undefined && !isBoosterStock(boosterStock)) {
    throw new Error("Stock de boosters local invalide.");
  }
  if (
    !Array.isArray(rows) ||
    !rows.every(isRow) ||
    typeof zen !== "number" ||
    !Number.isSafeInteger(zen) ||
    zen < 0 ||
    typeof xp !== "number" || !Number.isSafeInteger(xp) || xp < 0 ||
    new Set(rows.map((row) => row.id)).size !== rows.length ||
    (candidate["betaWelcomeClaimed"] !== undefined && typeof candidate["betaWelcomeClaimed"] !== "boolean")
  ) {
    throw new Error("Stockage invité invalide.");
  }
  if (!plus || typeof plus !== "object") throw new Error("État Zenkai+ invité invalide.");
  const data = plus as Record<string, unknown>;
  if (
    typeof data["active"] !== "boolean" ||
    typeof data["welcomeClaimed"] !== "boolean" ||
    (data["avatar"] !== null && typeof data["avatar"] !== "string")
  ) {
    throw new Error("État Zenkai+ invité invalide.");
  }
    return {
    rows: rows.map((row) => {
      if (isEventExclusiveCardId(row.card_id)) {
        return {
          ...row,
          transcended: false,
          awaken_attempted: false,
          customTranscendance: false,
        };
      }

      return isLegacyDemonSlayerTranscendanceCardId(row.card_id) && row.customTranscendance
        ? { ...row, customTranscendance: false }
        : row;
    }),
    zen,
    xp,
    market: candidate["market"],
    ...(levelRewards !== undefined ? { levelRewards: levelRewards as GuestLevelRewards } : {}),
    quests: candidate["quests"],
    secrets: candidate["secrets"],
    ...(pityByAccount !== undefined ? { pityByAccount: pityByAccount as Record<string, number> } : {}),
    boosterStock: (boosterStock as GuestBoosterStock | undefined)
      ?? readLegacyBoosterStock(),
    ...(candidate["betaWelcomeClaimed"] === true ? { betaWelcomeClaimed: true } : {}),
    plus: {
      active: data["active"],
      avatar: data["avatar"],
      welcomeClaimed: data["welcomeClaimed"],
      ...(data["tier"] !== undefined ? {
        tier: resolveSubscriptionTier(data["active"], data["tier"]),
      } : {}),
      ...(data["welcomeZenClaimed"] !== undefined ? {
        welcomeZenClaimed: resolveWelcomeZen(data["welcomeClaimed"], data["welcomeZenClaimed"]),
      } : {}),
    },
  };
}

function auctionProjection(market: unknown): string | null {
  if (market === undefined) return null;
  if (!market || typeof market !== "object" || !("listings" in market) || !Array.isArray(market.listings)) {
    throw new Error("Données du marché local invalides.");
  }
  return JSON.stringify({
    listings: market.listings.filter((item: unknown) =>
      !!item && typeof item === "object" && "kind" in item && item.kind === "auction"),
  });
}

export function syncGuestAuctionStorage(market: unknown) {
  const projection = auctionProjection(market);
  if (window.localStorage.getItem(MARKET_AUCTIONS_KEY) === projection) return;
  if (projection === null) window.localStorage.removeItem(MARKET_AUCTIONS_KEY);
  else window.localStorage.setItem(MARKET_AUCTIONS_KEY, projection);
}

function writeState(state: GuestState) {
  const previous = readState();
  const beforeSecrets = readSecretQuests(previous.secrets);
  const afterSecrets = readSecretQuests(state.secrets);
  const unlocked = afterSecrets.unlocked.filter((id) => !beforeSecrets.unlocked.includes(id));
  const previousXp = window.localStorage.getItem(PLAYER_XP_KEY);
  const xpChanged = previousXp !== String(state.xp);
  const previousAuctions = window.localStorage.getItem(MARKET_AUCTIONS_KEY);
  let auctionsWritten = false;
  let xpWritten = false;
  try {
    syncGuestAuctionStorage(state.market);
    auctionsWritten = previousAuctions !== auctionProjection(state.market);
    if (xpChanged) {
      window.localStorage.setItem(PLAYER_XP_KEY, String(state.xp));
      xpWritten = true;
    }
    window.localStorage.setItem(GUEST_COLLECTION_KEY, JSON.stringify(state));
  } catch (error) {
    if (xpWritten) {
      if (previousXp === null) window.localStorage.removeItem(PLAYER_XP_KEY);
      else window.localStorage.setItem(PLAYER_XP_KEY, previousXp);
    }
    if (auctionsWritten) {
      if (previousAuctions === null) window.localStorage.removeItem(MARKET_AUCTIONS_KEY);
      else window.localStorage.setItem(MARKET_AUCTIONS_KEY, previousAuctions);
    }
    throw error;
  }
  window.dispatchEvent(new Event("zenkai:guest-updated"));
  for (const id of unlocked) window.dispatchEvent(new CustomEvent("zenkai:secret-unlocked", { detail: id }));
  const from = levelProgress(previous.xp).level;
  const to = levelProgress(state.xp).level;
  if (to > from) window.dispatchEvent(new CustomEvent("zenkai:level-up", { detail: { from, to } }));
}

export function refreshGuestBoosterStock(
  stock: GuestBoosterStock,
  now = Date.now(),
  capacity: number = FREE_STOCK_CAP,
): GuestBoosterStock {
  if (!isBoosterStock(stock) || !isSubscriptionStockCap(capacity)) {
    throw new Error("Stock de boosters invalide.");
  }

  const previousCap = stock.capacity ?? 15;
  let next = stock;

  if (stock.count < previousCap) {
    const elapsed = Math.max(0, now - stock.updatedAt);
    const gained = Math.floor(elapsed / 600000);
    if (gained > 0) {
      const count = Math.min(previousCap, stock.count + gained);
      next = {
        ...stock,
        count,
        updatedAt: count === previousCap
          ? now
          : stock.updatedAt + gained * 600000,
      };
    }
  }

  if (capacity === previousCap) return next;

  return {
    ...next,
    capacity,
    updatedAt: next.count >= previousCap || next.count >= capacity
      ? now
      : next.updatedAt,
  };
}

export function syncGuestBoosterCapacity(capacity: number) {
  if (!SUBSCRIPTIONS_ENABLED) {
    capacity = getSubscriptionStockCap("free");
  }

  const state = readState();
  const stock = state.boosterStock ?? readLegacyBoosterStock();
  const next = refreshGuestBoosterStock(stock, Date.now(), capacity);

  if ((stock.capacity ?? 15) !== capacity) {
    writeState({ ...state, boosterStock: next });
  }

  return next;
}

export function getGuestBoosterStock(capacity?: number): GuestBoosterStock {
  const state = readState();

  const stock = state.boosterStock
    ?? readLegacyBoosterStock();

  return refreshGuestBoosterStock(
    stock, Date.now(),
    !SUBSCRIPTIONS_ENABLED
      ? getSubscriptionStockCap("free")
      : capacity ?? getSubscriptionStockCap(
          resolveSubscriptionTier(state.plus.active, state.plus.tier)
        )
  );
}


export function getGuestPity(account: string): number | undefined {
  const state = readState();

  if (
    state.pityByAccount &&
    Object.hasOwn(state.pityByAccount, account)
  ) {
    return state.pityByAccount[account];
  }

  const raw = window.localStorage.getItem(
    `zenkai_pity_v1:${account}`
  );

  if (raw === null) {
    return undefined;
  }

  const value = Number(raw);

  if (raw.trim() === "" || !isValidPity(value)) {
    throw new Error("Ancien compteur Mythique invalide.");
  }

  return value;
}


export function migrateGuestLevelRewards(): boolean {
  if (typeof window === "undefined") return false;

  const state = readState();

  if (state.xp === 0 && !state.levelRewards) {
    return false;
  }

  const level = levelProgress(state.xp).level;

  if (
    state.levelRewards &&
    state.levelRewards.lastRewardedLevel >= level
  ) {
    return false;
  }

  const migrated = addXp(state, 0);

  writeState(migrated);

  return true;
}

export function getGuestState(): GuestState {
  return readState();
}

export function updateGuestState<T>(
  update: (state: GuestState) => { state: GuestState; result: T },
): T {
  const { state, result } = update(readState());
  if (!Number.isSafeInteger(state.zen) || state.zen < 0 || !Number.isSafeInteger(state.xp) || state.xp < 0) throw new Error("Solde ou XP local invalide.");
  writeState(state);
  return result;
}

export function getGuestCollection() {
  return readState().rows;
}
export function getGuestBalance() {
  return readState().zen;
}

export function getGuestPlus() {
  const plus = readState().plus;
  if (!SUBSCRIPTIONS_ENABLED) {
    return { ...plus, active: false, tier: "free" as const, avatar: null };
  }
  return plus;
}

export function setGuestPlusTier(tier: SubscriptionTier) {
  if (!SUBSCRIPTIONS_ENABLED) {
    if (tier !== "free") {
      throw new Error("Abonnements indisponibles pendant la bêta.");
    }
    return 0;
  }

  const state = readState();
  const active = tier !== "free";
  resolveSubscriptionTier(active, tier);
  const claimed = resolveWelcomeZen(
    state.plus.welcomeClaimed,
    state.plus.welcomeZenClaimed,
  );
  const target = tier === "free" ? 0 : SUBSCRIPTION_TIERS[tier].welcomeZen;
  const welcome = Math.max(0, target - claimed);
  const zen = state.zen + welcome;
  if (!Number.isSafeInteger(zen)) throw new Error("Solde invité invalide.");
  writeState({
    ...state,
    zen,
    boosterStock: refreshGuestBoosterStock(
      state.boosterStock ?? readLegacyBoosterStock(),
      Date.now(),
      getSubscriptionStockCap(tier),
    ),
    plus: {
      ...state.plus,
      active,
      tier,
      welcomeClaimed: claimed > 0 || welcome > 0,
      welcomeZenClaimed: claimed + welcome,
    },
  });
  return welcome;
}

export function setGuestPlusActive(active: boolean) {
  if (!SUBSCRIPTIONS_ENABLED) {
    if (active) {
      throw new Error("Abonnements indisponibles pendant la bêta.");
    }
    return 0;
  }

  const state = readState();
  if (state.plus.tier !== undefined || state.plus.welcomeZenClaimed !== undefined) {
    const current = resolveSubscriptionTier(state.plus.active, state.plus.tier);
    return setGuestPlusTier(active ? (current === "free" ? "plus" : current) : "free");
  }
  const welcome = active && !state.plus.welcomeClaimed ? 300 : 0;
  const zen = state.zen + welcome;
  if (!Number.isSafeInteger(zen)) throw new Error("Solde invité invalide.");
  writeState({
    ...state,
    zen,
    boosterStock: refreshGuestBoosterStock(
      state.boosterStock ?? readLegacyBoosterStock(),
      Date.now(),
      getSubscriptionStockCap(active ? "plus" : "free"),
    ),
    plus: { ...state.plus, active, welcomeClaimed: state.plus.welcomeClaimed || active },
  });
  return welcome;
}

export function setGuestPlusAvatar(avatar: string | null) {
  if (!SUBSCRIPTIONS_ENABLED) {
    if (avatar !== null) {
      throw new Error("Avatars exclusifs indisponibles pendant la bêta.");
    }
    return;
  }

  const state = readState();
  if (avatar !== null && !canUseSubscriptionAvatar(
    avatar, resolveSubscriptionTier(state.plus.active, state.plus.tier)
  )) {
    throw new Error("Cet avatar nécessite un abonnement adapté.");
  }
  writeState({ ...state, plus: { ...state.plus, avatar } });
}

export function plusRecyclePercent(active: boolean | SubscriptionTier) {
  if (!SUBSCRIPTIONS_ENABLED) return 0;
  const tier = typeof active === "boolean"
    ? (active ? "plus" : "free")
    : active;
  return tier === "free" ? 0 : SUBSCRIPTION_TIERS[tier].recyclePercent;
}

export function plusRecycleBonus(base: number, active: boolean | SubscriptionTier) {
  return Math.ceil(base * plusRecyclePercent(active) / 100);
}

export function addGuestCollectionCards(
  cards: PulledCard[],
  zenCost = 0,
  boosterCost = 0,
    pityUpdate?: { account: string; counter: number },
  openedBoosters = 0,
    stockCapacity?: number,
  rewardBooster?: RewardBooster,
) {
   if (!Number.isSafeInteger(zenCost) || zenCost < 0) {
    throw new Error("Coût Zen invalide.");
  }

  if (
    pityUpdate &&
    (
      !pityUpdate.account.trim() ||
      !isValidPity(pityUpdate.counter)
    )
  ) {
    throw new Error("Compteur Mythique invalide.");
  }


  const breakdown: OpeningXpBreakdown = {
    boosterXp: 0,
    discoveryXp: 0,
    discoveries: {},
  };

  return updateGuestState((state) => {
    let levelRewards = state.levelRewards;

    if (rewardBooster === "sceau_mythique") {
      throw new Error(
        "Un Sceau Mythique doit etre active separement."
      );
    }

    if (rewardBooster !== undefined) {
      if (zenCost !== 0 || boosterCost !== 0) {
        throw new Error("Un booster de recompense ne doit avoir aucun autre cout.");
      }

      if (!Number.isSafeInteger(openedBoosters) || openedBoosters < 1) {
        throw new Error("Nombre de boosters de recompense invalide.");
      }

      const available = levelRewards?.boosters[rewardBooster] ?? 0;

      if (!levelRewards || available < openedBoosters) {
        throw new Error("Stock de boosters de recompense insuffisant.");
      }

      levelRewards = {
        ...levelRewards,
        boosters: {
          ...levelRewards.boosters,
          [rewardBooster]: available - openedBoosters,
        },
      };
    }

       if (state.zen < zenCost) {
      throw new Error("Solde Zen insuffisant.");
    }

    if (!Number.isSafeInteger(boosterCost) || boosterCost < 0) {
      throw new Error("Coût en boosters invalide.");
    }

    const capacity = !SUBSCRIPTIONS_ENABLED
      ? getSubscriptionStockCap("free")
      : stockCapacity ?? getSubscriptionStockCap(
          resolveSubscriptionTier(state.plus.active, state.plus.tier)
        );
    const stock = refreshGuestBoosterStock(
      state.boosterStock ?? readLegacyBoosterStock(),
      Date.now(), capacity
    );

    if (stock.count < boosterCost) {
      throw new Error("Stock de boosters insuffisant.");
    }

    const nextStock = {
      ...stock,
      count: stock.count - boosterCost,
      updatedAt: boosterCost > 0 && stock.count >= capacity
        ? Date.now()
        : stock.updatedAt,
    };


    const ids = new Set(state.rows.map((row) => row.id));
    const now = Date.now();

    const added = cards.map((item, index) => {
      if (ids.has(item.userCardId)) {
        throw new Error("Identifiant de copie invité déjà utilisé.");
      }

      ids.add(item.userCardId);

      return {
        id: item.userCardId,
        card_id: item.card.id,
        obtained_at: new Date(now + index).toISOString(),
        transcended: !isEventExclusiveCardId(item.card.id) && item.transcended === true,
        awaken_attempted: false,
        customTranscendance: !isEventExclusiveCardId(item.card.id) && item.customTranscendance === true,
      };
    });

       if (!Number.isSafeInteger(openedBoosters) || openedBoosters < 0) {
      throw new Error("Nombre de boosters invalide.");
    }

       let nextState: GuestState = {
      ...state,
      rows: [...state.rows, ...added],
      zen: state.zen - zenCost,
      boosterStock: nextStock,
      ...(levelRewards !== undefined ? { levelRewards } : {}),

      ...(pityUpdate ? {
        pityByAccount: {
          ...state.pityByAccount,
          [pityUpdate.account]: pityUpdate.counter,
        },
      } : {}),
    };

    if (openedBoosters > 0) {
      nextState = withBoosterOpen(
        nextState,
        null,
        openedBoosters,
        state.rows.map((row) => row.card_id),
        cards.map((item) => item.card.id),
        new Date(),
        cards,
        breakdown
      );

      nextState = withSecretDraw(
        nextState,
        openedBoosters,
        cards
      );
    }

    return {
      state: nextState,
      result: breakdown,
    };
  });
}


export function redeemMythicSeal(
  item: PulledCard
): OpeningXpBreakdown {
  if (
    item.card.rarity !== "mythique" ||
    item.transcended ||
    item.customTranscendance ||
    isTranscendanceCatalogCard(item.card)
  ) {
    throw new Error("Carte invalide pour un Sceau Mythique.");
  }

  return updateGuestState((state) => {
    const rewards = state.levelRewards;
    const available = rewards?.boosters.sceau_mythique ?? 0;

    if (!rewards || available < 1) {
      throw new Error("Stock de Sceaux Mythiques insuffisant.");
    }

    if (
      !item.userCardId.trim() ||
      state.rows.some(row => row.id === item.userCardId)
    ) {
      throw new Error("Identifiant de copie invalide ou deja utilise.");
    }

    const breakdown: OpeningXpBreakdown = {
      boosterXp: 0,
      discoveryXp: 0,
      discoveries: {},
    };

    const nextState: GuestState = {
      ...state,
      rows: [
        ...state.rows,
        {
          id: item.userCardId,
          card_id: item.card.id,
          obtained_at: new Date().toISOString(),
          transcended: false,
          awaken_attempted: false,
          customTranscendance: false,
        },
      ],
      levelRewards: {
        ...rewards,
        boosters: {
          ...rewards.boosters,
          sceau_mythique: available - 1,
        },
      },
    };

    return {
      state: withMythicSealDiscovery(
        nextState,
        state.rows.map(row => row.card_id),
        item,
        breakdown
      ),
      result: breakdown,
    };
  });
}


export function guestDuplicates(rows: GuestOwnedRow[], cards: Card[]) {
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const groups = new Map<string, GuestOwnedRow[]>();
  for (const row of rows) {
    const card = cardsById.get(row.card_id);
    if (isEventExclusiveCardId(row.card_id) || !card || card.rarity === "duo" || card.rarity === "secrete" || row.transcended || row.customTranscendance || isTranscendanceCatalogCard(card))
      continue;
    const group = groups.get(row.card_id) ?? [];
    group.push(row);
    groups.set(row.card_id, group);
  }
  return [...groups.values()].flatMap((group) =>
    [...group]
      .sort((a, b) => Date.parse(a.obtained_at) - Date.parse(b.obtained_at) || a.id.localeCompare(b.id))
      .slice(1),
  );
}

function groupRecycleCopies(copies: GuestOwnedRow[], cards: Card[], active: boolean | SubscriptionTier) {
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const groups = new Map<CatalogRarity, { copies: GuestOwnedRow[]; base: number; gain: number }>();
  for (const copy of copies) {
    const card = cardsById.get(copy.card_id);
    if (isEventExclusiveCardId(copy.card_id) || !card || card.rarity === "duo" || card.rarity === "secrete") {
      throw new Error("Carte non recyclable.");
    }
    const group = groups.get(card.rarity) ?? { copies: [], base: 0, gain: 0 };
    group.copies.push(copy);
    group.base += getCardRecycleValue(card);
    group.gain = group.base + plusRecycleBonus(group.base, active);
    groups.set(card.rarity, group);
  }
  return groups;
}

export function guestRecycleGroups(rows: GuestOwnedRow[], cards: Card[], active: boolean | SubscriptionTier) {
  return groupRecycleCopies(guestDuplicates(rows, cards), cards, active);
}

export function recycleGuestCollection(
  copyIds: string[],
  cards: Card[],
  expected?: { rarities?: readonly CatalogRarity[]; total: number },
  bonusActive?: boolean | SubscriptionTier,
) {

  const state = readState();
  const active = SUBSCRIPTIONS_ENABLED
    ? bonusActive ?? resolveSubscriptionTier(state.plus.active, state.plus.tier)
    : "free";
  const eligible = new Map(guestDuplicates(state.rows, cards).map((row) => [row.id, row]));
  const ids = new Set(copyIds);
  if (ids.size !== copyIds.length || ids.size === 0 || [...ids].some((id) => !eligible.has(id))) {
    throw new Error("Les doublons ont changé. Actualise la collection.");
  }
  if (expected?.rarities) {
    const current = guestRecycleGroups(state.rows, cards, active);
    const selected = expected.rarities.flatMap((rarity) => current.get(rarity)?.copies ?? []);
    if (selected.length !== ids.size || selected.some((row) => !ids.has(row.id)))
      throw new Error("Les doublons ont changé. Vérifie la sélection.");
  }
  const selectedRows = [...ids].map((id) => eligible.get(id)!);
  const total = [...groupRecycleCopies(selectedRows, cards, active).values()]
    .reduce((sum, group) => sum + group.gain, 0);
  if (expected && total !== expected.total)
    throw new Error("Le gain a changé. Vérifie la sélection et ton statut Zenkai+.");
  const zen = state.zen + total;
  if (!Number.isSafeInteger(zen)) throw new Error("Solde invité invalide.");
    const nextState = withQuestActivity(
    {
      ...state,
      rows: state.rows.filter((row) => !ids.has(row.id)),
      zen,
    },
    null,
    "recycled",
    ids.size
  );

  writeState(nextState);
  return total;
}
