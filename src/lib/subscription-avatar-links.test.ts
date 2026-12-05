import { describe, expect, it } from "vitest";
import {
  PLUS_AVATARS,
  buildSubscriptionAvatars,
  canUseSubscriptionAvatar,
} from "./subscription-avatars";
import {
  CUSTOM_TRANSCENDANCE_CARDS,
} from "./transcendance-cards";

describe("Associations permanentes des avatars", () => {
  it("preserve les 15 identifiants et leur ordre", () => {
    expect(PLUS_AVATARS.map(a => a.id)).toEqual([
      "goku", "gojo", "luffy", "sukuna", "kirua",
      "sasuke", "vegeta", "zoro", "naruto", "ichigo",
      "jinwoo", "shinra", "kawaki", "all-might", "escanor",
    ]);
    expect(new Set(PLUS_AVATARS.map(a => a.cardId)).size)
      .toBe(15);
  });

  it("recupere les illustrations du catalogue", () => {
    for (const avatar of PLUS_AVATARS) {
      const card = CUSTOM_TRANSCENDANCE_CARDS.find(
        item => item.id === avatar.cardId
      );
      expect(card).toBeDefined();
      expect(avatar.image).toBe(card?.image_url);
    }
  });

  it("conserve Sukuna apres un changement illustration", () => {
    const cards = CUSTOM_TRANSCENDANCE_CARDS.map(card =>
      card.id === "sukuna-fuga-transcendance"
        ? { ...card, image_url: "/nouveau-sukuna-test.webp" }
        : card
    );

    const avatars = buildSubscriptionAvatars(cards);
    const sukuna = avatars.find(a => a.id === "sukuna");

    expect(sukuna?.cardId).toBe("sukuna-fuga-transcendance");
    expect(sukuna?.image).toBe("/nouveau-sukuna-test.webp");
    expect(avatars).toHaveLength(15);
  });

  it("distingue deux cartes utilisant la meme illustration", () => {
    const cards = CUSTOM_TRANSCENDANCE_CARDS.map(card =>
      ({ ...card, image_url: "/image-test.webp" })
    );

    const avatars = buildSubscriptionAvatars(cards);
    expect(new Set(avatars.map(a => a.cardId)).size).toBe(15);
  });

  it("conserve les avantages cumulatifs des abonnements", () => {
    for (const [tier, count] of [
      ["free", 0],
      ["plus", 5],
      ["premium", 10],
      ["ultimate", 15],
    ] as const) {
      expect(
        PLUS_AVATARS.filter(a =>
          canUseSubscriptionAvatar(a.id, tier)
        )
      ).toHaveLength(count);
    }
  });

  it("detecte une carte de reference manquante", () => {
    expect(() => buildSubscriptionAvatars(
      CUSTOM_TRANSCENDANCE_CARDS.filter(
        card => card.id !== "sukuna-fuga-transcendance"
      )
    )).toThrow("sukuna-fuga-transcendance");
  });
});
