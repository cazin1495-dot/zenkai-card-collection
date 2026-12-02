import { SUBSCRIPTION_TIERS, type SubscriptionTier } from "./subscription-tiers";

export const PLUS_AVATARS = [
  { id: "goku", name: "Goku Ultra Instinct", image: "/goku%20ui.png" },
  { id: "gojo", name: "Gojo Sixième Œil", image: "/gojo%20satoru.webp" },
  { id: "luffy", name: "Luffy Gear 5", image: "/luffy%20gear%205.jpg" },
  { id: "sukuna", name: "Sukuna Fuga", image: "/sukuna%20eveil%201.jpg" },
  { id: "kirua", name: "Kirua Godspeed", image: "/kirua.jpg" },

  { id: "sasuke", name: "Sasuke Susanoo Parfait", image: "/sasuke.jpg" },
  { id: "vegeta", name: "Vegeta Ultra Ego", image: "/vegeta.jpg" },
  { id: "zoro", name: "Zoro Roi des Enfers", image: "/zoro.webp" },
  { id: "naruto", name: "Naruto Baryon", image: "/naruto%20bayron.jpg" },
  { id: "ichigo", name: "Ichigo Bankai", image: "/ichigo%20bankai.webp" },

  { id: "jinwoo", name: "Sung Jinwoo", image: "/sung%20jin%20woo.jpg" },
  { id: "shinra", name: "Shinra Shinrabanshōman", image: "/shinra.jpg" },
  { id: "kawaki", name: "Kawaki", image: "/kawaki.jpg" },
  { id: "all-might", name: "All Might Armored", image: "/all%20might.jpg" },
  { id: "escanor", name: "Escanor The One", image: "/escanor.webp" },
] as const;

export function canUseSubscriptionAvatar(
  id: string | null | undefined,
  tier: SubscriptionTier,
): boolean {
  const index = PLUS_AVATARS.findIndex(avatar => avatar.id === id);
  return tier !== "free" && index >= 0
    && index < SUBSCRIPTION_TIERS[tier].avatarCount;
}
