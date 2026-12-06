import { beforeEach, describe, expect, it } from "vitest";
import { SUBSCRIPTIONS_ENABLED } from "./subscription-policy";
import {
  getPlus,
  getSubscriptionTier,
  setPlus,
  plusKey,
} from "./subscription";
import {
  getGuestPlus,
  getGuestBalance,
  setGuestPlusActive,
  setGuestPlusTier,
  setGuestPlusAvatar,
  plusRecycleBonus,
} from "./guest-collection";

describe("Protections des abonnements pendant la beta", () => {
  beforeEach(() => localStorage.clear());

  it("maintient les abonnements desactives", () => {
    expect(SUBSCRIPTIONS_ENABLED).toBe(false);
  });

  it.each(["plus", "premium", "ultimate"] as const)(
    "interdit l'activation directe du palier %s",
    (tier) => {
      const balance = getGuestBalance();

      expect(() => setGuestPlusTier(tier)).toThrow();
      expect(() => setPlus(null, true, { tier })).toThrow();
      expect(() => setPlus("joueur-test", false, { tier })).toThrow();

      expect(getGuestBalance()).toBe(balance);
      expect(getGuestPlus().active).toBe(false);
    }
  );

  it("bloque l'ancienne activation VIP", () => {
    expect(() => setGuestPlusActive(true)).toThrow();
    expect(() => setPlus(null, true, { active: true })).toThrow();
  });

  it("neutralise un ancien abonnement local", () => {
    localStorage.setItem(
      plusKey("joueur-test"),
      JSON.stringify({
        active: true,
        tier: "ultimate",
        avatar: null,
      })
    );

    expect(getSubscriptionTier(getPlus("joueur-test", false)))
      .toBe("free");

    expect(getPlus("joueur-test", false).active).toBe(false);
  });

  it("supprime tous les bonus de recyclage", () => {
    expect(plusRecycleBonus(100, true)).toBe(0);
    expect(plusRecycleBonus(100, "plus")).toBe(0);
    expect(plusRecycleBonus(100, "premium")).toBe(0);
    expect(plusRecycleBonus(100, "ultimate")).toBe(0);
  });

  it("interdit les avatars exclusifs", () => {
    expect(() => setGuestPlusAvatar("avatar-test")).toThrow();
    expect(() => setPlus(null, true, {
      avatar: "avatar-test",
    })).toThrow();
  });
});
