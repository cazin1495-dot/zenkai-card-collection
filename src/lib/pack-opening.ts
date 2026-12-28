import type { PackId, Rarity } from "./cards";

/** Opening presentation is independent from database drop rules. */
export type OpeningRarity = Rarity;
/** Visual cue only; never a catalogue rarity or a server drop rule. */
export type OpeningBeam = OpeningRarity | "duo_secrete" | "manga";
const ORDER: OpeningRarity[] = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique", "duo", "transcendance", "secrete"];

export type RarityGlowEffect = "none" | "neutral" | "soft" | "pulse" | "double" | "holographic";
export type RarityParticleTone = "none" | "gold" | "light";

type RarityGlowConfig = {
  color: string;
  effect: RarityGlowEffect;
  flash: boolean;
  particles: number;
  particleTone: RarityParticleTone;
  shake: boolean;
};

export const RARITY_GLOW_CONFIG: Record<OpeningRarity, RarityGlowConfig> = {
  commune: {
    color: "transparent",
    effect: "none",
    flash: false,
    particles: 0,
    particleTone: "none",
    shake: false,
  },
  non_commune: {
    color: "#22c55e",
    effect: "neutral",
    flash: false,
    particles: 0,
    particleTone: "none",
    shake: false,
  },
  rare: {
    color: "#3b82f6",
    effect: "soft",
    flash: false,
    particles: 0,
    particleTone: "none",
    shake: false,
  },
  epique: {
    color: "#a855f7",
    effect: "pulse",
    flash: true,
    particles: 0,
    particleTone: "none",
    shake: false,
  },
  legendaire: {
    color: "#f59e0b",
    effect: "double",
    flash: true,
    particles: 6,
    particleTone: "gold",
    shake: false,
  },
  mythique: {
    color: "#ef4444",
    effect: "holographic",
    flash: true,
    particles: 8,
    particleTone: "light",
    shake: true,
  },
  duo: {
    color: "#10b981",
    effect: "soft",
    flash: false,
    particles: 0,
    particleTone: "none",
    shake: false,
  },
  secrete: { color: "#dc2626", effect: "none", flash: false, particles: 0, particleTone: "none", shake: false },
  transcendance: {
    color: "#e2e8f0",
    effect: "holographic",
    flash: true,
    particles: 16,
    particleTone: "light",
    shake: true,
  },
};

export function normalizeOpeningRarity(value?: string | null): OpeningRarity {
  const key = (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s_-]/g, "");
  const aliases: Record<string, OpeningRarity> = {
    commun: "commune", commune: "commune", common: "commune",
    peucommun: "non_commune", peucommune: "non_commune", noncommun: "non_commune", noncommune: "non_commune", uncommon: "non_commune",
    rare: "rare", epique: "epique", epic: "epique", legendaire: "legendaire", legendary: "legendaire", mythique: "mythique", mythic: "mythique", transcendance: "transcendance", transcendence: "transcendance", duo: "duo", secrete: "secrete",
  };
  return aliases[key] ?? "commune";
}
export function bestOpeningRarity(rarities: string[]): OpeningRarity | null {
  return rarities.map(normalizeOpeningRarity).reduce<OpeningRarity | null>((best, rarity) => best === null || ORDER.indexOf(rarity) > ORDER.indexOf(best) ? rarity : best, null);
}
/** The Duo pack can only contain secret cards of the Duo Secret subtype. */
export function bestOpeningBeam(rarities: string[], pack: PackId): OpeningBeam | null {
  const best = bestOpeningRarity(rarities);
  return pack === "duo" && best === "secrete" ? "duo_secrete" : best;
}
export function packSealToken(rarity?: string | null) {
  if (rarity === "manga") return "#e9d5ff";
  if (rarity === "duo_secrete") return "var(--opening-duo_secrete)";
  return `var(--opening-${normalizeOpeningRarity(rarity)})`;
}
export function openingEffects(value?: string | null) {
  const rarity = normalizeOpeningRarity(value);
  return { sparks: rarity === "rare" ? 8 : rarity === "epique" ? 14 : rarity === "mythique" || rarity === "transcendance" ? 30 : 0, rays: rarity === "legendaire" ? 7 : 0, jackpot: rarity === "mythique" || rarity === "transcendance", suspense: rarity === "epique" || rarity === "legendaire" || rarity === "mythique" || rarity === "transcendance" };
}
