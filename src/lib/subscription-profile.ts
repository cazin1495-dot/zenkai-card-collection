import type { SubscriptionTier } from "./subscription-tiers";

export const PROFILE_BANNERS = [
  { id: "solar", name: "Or Solaire", tier: "free", className: "from-amber-700/70 via-violet-950 to-slate-950" },
  { id: "imperial", name: "Violet Impérial", tier: "free", className: "from-violet-800/80 via-fuchsia-950 to-slate-950" },
  { id: "cosmic", name: "Crépuscule cosmique", tier: "free", className: "from-indigo-950 via-purple-800/70 to-amber-800/60" },
  { id: "premium-aura", name: "Aura impériale", tier: "premium", className: "from-violet-950 via-purple-700 to-indigo-950" },
  { id: "premium-nebula", name: "Nébuleuse violette", tier: "premium", className: "from-indigo-950 via-fuchsia-800 to-purple-950" },
  { id: "ultimate-celestial", name: "Empire céleste", tier: "ultimate", className: "from-violet-950 via-amber-700 to-slate-950" },
  { id: "ultimate-eclipse", name: "Éclipse dorée", tier: "ultimate", className: "from-black via-amber-800 to-violet-950" },
] as const;

export const SUBSCRIPTION_TITLES = [
  { name: "Collectionneur d'élite", tier: "premium" },
  { name: "Souverain Céleste", tier: "ultimate" },
] as const;

export const USERNAME_COLORS = [
  { id: "gold", name: "Or", color: "#facc15" },
  { id: "violet", name: "Violet", color: "#c084fc" },
  { id: "blue", name: "Bleu", color: "#60a5fa" },
  { id: "rose", name: "Rose", color: "#fb7185" },
  { id: "emerald", name: "Émeraude", color: "#34d399" },
  { id: "white", name: "Blanc", color: "#ffffff" },
] as const;

export function hasProfileTier(
  current: SubscriptionTier,
  required: SubscriptionTier,
): boolean {
  const ranks = { free: 0, plus: 1, premium: 2, ultimate: 3 };
  return ranks[current] >= ranks[required];
}
