// Not part of level rewards or Advent rewards. Ownership is server-authorized.
export const DAI_BANNERS = [
  { id: "dai_dragon_infini", name: "Dai · Dragon de l’Infini", category: "banner", level: 0, color: "#f4bd69" },
  { id: "dai_empereur_ombres", name: "Dai · Empereur des Ombres", category: "banner", level: 0, color: "#ff4b57" },
  { id: "dai_dieu_zenkai", name: "Dai · Dieu de Zenkai", category: "banner", level: 0, color: "#ffe4a0" },
  { id: "dai_transcendance_absolue", name: "Dai · Transcendance Absolue", category: "banner", level: 0, color: "#8ffcff" },
] as const;
export type DaiBannerId = (typeof DAI_BANNERS)[number]["id"];
export function isDaiBanner(id: string): id is DaiBannerId {
  return DAI_BANNERS.some(item => item.id === id);
}

// Personal banners have no progression unlock. Keep the four Dai IDs distinct.
export const IKEA_BANNER = { id: "ikea_sukuna", name: "Ikea · Sukuna chibi", category: "banner", level: 0, color: "#fb4779" } as const;
export const DAI_LUFFY_BANNER = { id: "dai_luffy_gear5", name: "Dai · Luffy Gear 5", category: "banner", level: 0, color: "#ffe4a0" } as const;
export const AQUAELLI_BANNER = { id: "aquaelli_ogerpon", name: "Aquaelli · Ogerpon chibi", category: "banner", level: 0, color: "#b8d47c" } as const;
export const KOTA_BANNER = { id: "kota_kaneki", name: "Kota · Kaneki — L’Éveil du Ghoul", category: "banner", level: 0, color: "#e74663" } as const;
export const CHAMA_BANNER = { id: "chama_tiplouf", name: "Chama · Tiplouf", category: "banner", level: 0, color: "#7dd3fc" } as const;
export const JESAISPLUS_BANNER = { id: "jesaisplus_kirua", name: "Jesaisplus · Kirua chibi", category: "banner", level: 0, color: "#a5b4fc" } as const;
export const EXCLUSIVE_BANNERS = [...DAI_BANNERS, IKEA_BANNER, DAI_LUFFY_BANNER, AQUAELLI_BANNER, KOTA_BANNER, CHAMA_BANNER, JESAISPLUS_BANNER] as const;
export type ExclusiveBannerId = (typeof EXCLUSIVE_BANNERS)[number]["id"];
export function isExclusiveBanner(id: string): id is ExclusiveBannerId {
  return EXCLUSIVE_BANNERS.some(item => item.id === id);
}
