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
