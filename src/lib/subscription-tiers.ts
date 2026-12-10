export const SUBSCRIPTION_TIERS = {
  plus: {
    name: "Zenkai+",
    priceCents: 399,
    stock: 20,
    welcomeZen: 300,
    recyclePercent: 20,
    avatarCount: 5,
  },
  premium: {
    name: "Zenkai Premium",
    priceCents: 699,
    stock: 25,
    welcomeZen: 600,
    recyclePercent: 35,
    avatarCount: 10,
  },
  ultimate: {
    name: "Zenkai Ultimate",
    priceCents: 999,
    stock: 30,
    welcomeZen: 1000,
    recyclePercent: 50,
    avatarCount: 15,
  },
} as const;

export type PaidTier = keyof typeof SUBSCRIPTION_TIERS;
export type SubscriptionTier = "free" | PaidTier;

export function resolveSubscriptionTier(
  active: boolean,
  tier?: unknown,
): SubscriptionTier {
  if (tier === undefined) return active ? "plus" : "free";
  if (tier === "free" && !active) return tier;
  if (active && (tier === "plus" || tier === "premium" || tier === "ultimate")) return tier;
  throw new Error("Palier Zenkai invalide.");
}

export function resolveWelcomeZen(
  claimed: boolean,
  amount?: unknown,
): number {
  if (amount === undefined) return claimed ? 300 : 0;
  if (!claimed && amount === 0) return 0;
  if (claimed && (amount === 300 || amount === 600 || amount === 1000)) return amount;
  throw new Error("Bonus de bienvenue Zenkai invalide.");
}

export const FREE_STOCK_CAP = 20;

export function getSubscriptionStockCap(tier: SubscriptionTier) {
  return tier === "free"
    ? FREE_STOCK_CAP
    : SUBSCRIPTION_TIERS[tier].stock;
}

export function isSubscriptionStockCap(value: unknown): boolean {
  return value === 15 || value === FREE_STOCK_CAP ||
    Object.values(SUBSCRIPTION_TIERS).some(tier => tier.stock === value);
}
