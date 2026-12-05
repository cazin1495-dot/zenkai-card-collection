import { CUSTOM_TRANSCENDANCE_CARDS, type CustomTranscendanceCard } from "./transcendance-cards";
import { SUBSCRIPTION_TIERS, type SubscriptionTier } from "./subscription-tiers";

const SUBSCRIPTION_AVATAR_DEFINITIONS = [
  { id: "goku", name: "Goku Ultra Instinct", cardId: "goku-ui-transcendance" },
  { id: "gojo", name: "Gojo Sixième Œil", cardId: "gojo-satoru-TR" },
  { id: "luffy", name: "Luffy Gear 5", cardId: "luffy-gear-5-transcendance" },
  { id: "sukuna", name: "Sukuna Fuga", cardId: "sukuna-fuga-transcendance" },
  { id: "kirua", name: "Kirua Godspeed", cardId: "kirua-TR" },

  { id: "sasuke", name: "Sasuke Susanoo Parfait", cardId: "sasuke-TR" },
  { id: "vegeta", name: "Vegeta Ultra Ego", cardId: "vegeta-ultra-ego-TR" },
  { id: "zoro", name: "Zoro Roi des Enfers", cardId: "zoro-TR" },
  { id: "naruto", name: "Naruto Baryon", cardId: "naruto-baryon-transcendance" },
  { id: "ichigo", name: "Ichigo Bankai", cardId: "ichigo-bankai-transcendance" },

  { id: "jinwoo", name: "Sung Jinwoo", cardId: "sung-jinwoo-TR" },
  { id: "shinra", name: "Shinra Shinrabanshōman", cardId: "shinra-TR" },
  { id: "kawaki", name: "Kawaki", cardId: "kawaki-TR" },
  { id: "all-might", name: "All Might Armored", cardId: "all-might-armored-TR" },
  { id: "escanor", name: "Escanor The One", cardId: "escanor-TR" },
] as const;

/**
 * Stable card identifiers connect subscription avatars
 * to the Transcendance catalogue.
 */
export function buildSubscriptionAvatars(
  cards: readonly Pick<
    CustomTranscendanceCard, "id" | "image_url"
  >[],
) {
  return SUBSCRIPTION_AVATAR_DEFINITIONS.map(avatar => {
    const card = cards.find(item => item.id === avatar.cardId);

    if (!card) {
      throw new Error(
        `Carte Transcendance introuvable : ${avatar.cardId}`
      );
    }

    return {
      ...avatar,
      image: card.image_url,
    };
  });
}

export const PLUS_AVATARS = buildSubscriptionAvatars(
  CUSTOM_TRANSCENDANCE_CARDS
);

export function canUseSubscriptionAvatar(
  id: string | null | undefined,
  tier: SubscriptionTier,
): boolean {
  const index = PLUS_AVATARS.findIndex(avatar => avatar.id === id);
  return tier !== "free" && index >= 0
    && index < SUBSCRIPTION_TIERS[tier].avatarCount;
}
