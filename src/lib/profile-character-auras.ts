// Character artwork only: unlock policy is deliberately separate.
export const CHARACTER_PROFILE_AURAS = [
  { id: "aura_goku_ultra_instinct", name: "Goku — Ultra Instinct", category: "aura", asset: "/profile-auras/zenkai-goku-ultra-instinct.webp", staticAsset: "/profile-auras/zenkai-goku-ultra-instinct.static.webp" },
  { id: "aura_sukuna_energie_maudite", name: "Sukuna — Énergie maudite", category: "aura", asset: "/profile-auras/zenkai-sukuna-aura.webp", staticAsset: "/profile-auras/zenkai-sukuna-aura.static.webp" },
  { id: "aura_ichigo_bankai", name: "Ichigo — Bankai", category: "aura", asset: "/profile-auras/zenkai-ichigo-bankai-aura.webp", staticAsset: "/profile-auras/zenkai-ichigo-bankai-aura.static.webp" },
  { id: "aura_naruto_kyubi", name: "Naruto — Chakra de Kyûbi", category: "aura", asset: "/profile-auras/zenkai-naruto-kyubi-aura.webp", staticAsset: "/profile-auras/zenkai-naruto-kyubi-aura.static.webp" },
  { id: "aura_sasuke_susanoo", name: "Sasuke — Susanoo", category: "aura", asset: "/profile-auras/zenkai-sasuke-susanoo-aura.webp", staticAsset: "/profile-auras/zenkai-sasuke-susanoo-aura.static.webp" },
  { id: "aura_shoto_phosphore", name: "Shoto — Phosphore", category: "aura", asset: "/profile-auras/zenkai-shoto-phosphore-aura-v1.webp", staticAsset: "/profile-auras/zenkai-shoto-phosphore-aura-v1.static.webp" },
  { id: "aura_izuku_one_for_all", name: "Izuku — One For All", category: "aura", asset: "/profile-auras/zenkai-izuku-one-for-all-aura.webp", staticAsset: "/profile-auras/zenkai-izuku-one-for-all-aura.static.webp" },
  { id: "aura_katsuki_explosion", name: "Katsuki — Explosion", category: "aura", asset: "/profile-auras/zenkai-katsuki-explosion-aura.webp", staticAsset: "/profile-auras/zenkai-katsuki-explosion-aura.static.webp" },
] as const;

export function characterProfileAura(id: string) {
  return CHARACTER_PROFILE_AURAS.find(item => item.id === id);
}
