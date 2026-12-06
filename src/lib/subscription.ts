import {
  getGuestPlus,
  setGuestPlusActive,
  setGuestPlusTier,
  setGuestPlusAvatar,
  type GuestPlus,
} from "./guest-collection";
import type { Card } from "./cards";

import { resolveSubscriptionTier } from "./subscription-tiers";

export type PlusState = Pick<GuestPlus, "active" | "avatar" | "tier">;

export function getSubscriptionTier(state?: PlusState | null) {
  if (!SUBSCRIPTIONS_ENABLED) return "free" as const;
  return resolveSubscriptionTier(state?.active ?? false, state?.tier);
}
import { PLUS_AVATARS, canUseSubscriptionAvatar } from "./subscription-avatars";
export { PLUS_AVATARS, canUseSubscriptionAvatar };

export const PLUS_UPDATED = "zenkai:plus-updated";

import { SUBSCRIPTIONS_ENABLED } from "./subscription-policy";
export { SUBSCRIPTIONS_ENABLED };

export function plusAvatarImage(
  id: string | null | undefined,
  _cards: readonly Card[],
): string | undefined {
  return PLUS_AVATARS.find(item => item.id === id)?.image;
}

export function plusKey(userId: string) {
  return `zenkai:plus:${userId}`;
}

export function getPlus(userId: string | null, guest: boolean): PlusState {
  if (!SUBSCRIPTIONS_ENABLED) return { active: false, avatar: null, tier: "free" };
  if (guest) return getGuestPlus();
  if (!userId || typeof window === "undefined") return { active: false, avatar: null };
  const raw = window.localStorage.getItem(plusKey(userId));
  if (raw === null) return { active: false, avatar: null };
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") throw new Error("État Zenkai+ invalide.");
  const state = parsed as Record<string, unknown>;
  if (
    typeof state["active"] !== "boolean" ||
    (state["avatar"] !== null && typeof state["avatar"] !== "string")
  ) {
    throw new Error("État Zenkai+ invalide.");
  }
  return {
    active: state["active"],
    avatar: state["avatar"],
    ...(state["tier"] !== undefined ? {
      tier: resolveSubscriptionTier(state["active"], state["tier"]),
    } : {}),
  };
}

export function setPlus(userId: string | null, guest: boolean, update: Partial<PlusState>) {
  if (!SUBSCRIPTIONS_ENABLED) {
    if (
      update.active === true ||
      (update.tier !== undefined && update.tier !== "free") ||
      update.avatar != null
    ) {
      throw new Error("Abonnements indisponibles pendant la bêta.");
    }
    return 0;
  }

  if (!userId && !guest) throw new Error("Connecte-toi ou utilise le mode invité.");
  if ([update.active, update.avatar, update.tier].filter(v => v !== undefined).length > 1)
    throw new Error("Une seule modification Zenkai+ à la fois.");
  if (
    update.avatar !== undefined &&
    update.avatar !== null &&
    !PLUS_AVATARS.some((avatar) => avatar.id === update.avatar)
  ) {
    throw new Error("Avatar Zenkai+ inconnu.");
  }
  if (update.avatar && !canUseSubscriptionAvatar(
    update.avatar, getSubscriptionTier(getPlus(userId, guest))
  )) {
    throw new Error("Cet avatar nécessite un abonnement supérieur.");
  }
  if (update.tier !== undefined)
    resolveSubscriptionTier(update.tier !== "free", update.tier);
  if (guest) {
    if (update.tier !== undefined) return setGuestPlusTier(update.tier);
    if (update.active !== undefined) return setGuestPlusActive(update.active);
    if (update.avatar !== undefined) setGuestPlusAvatar(update.avatar);
  } else {
    if (!userId) throw new Error("Compte indisponible.");
    const state = { ...getPlus(userId, false), ...update };
    if (update.tier !== undefined) {
      state.active = update.tier !== "free";
    } else if (update.active !== undefined && state.tier !== undefined) {
      state.tier = update.active
        ? (state.tier === "free" ? "plus" : state.tier)
        : "free";
    }
    if (update.avatar && !state.active) throw new Error("Active Zenkai+ pour choisir un avatar.");
    window.localStorage.setItem(plusKey(userId), JSON.stringify(state));
    window.dispatchEvent(new Event(PLUS_UPDATED));
  }
  return 0;
}
