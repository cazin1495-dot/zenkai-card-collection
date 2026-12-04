import { z } from "zod";

export const BANNER_PALETTE = [
  "#581c87",
  "#0f172a",
  "#1e40af",
  "#9f1239",
  "#854d0e",
  "#065f46",
  "#475569",
  "#155e75",
  "#111111",
  "#86198f",
] as const;

export const customBannerSchema = z.object({
  primary: z.enum(BANNER_PALETTE),
  secondary: z.enum(BANNER_PALETTE),
  angle: z.union([
    z.literal(90),
    z.literal(135),
    z.literal(180),
  ]),
  pattern: z.enum([
    "none",
    "stars",
    "energy",
    "geometry",
  ]),
}).strict();

export type CustomBanner = z.infer<
  typeof customBannerSchema
>;

export const DEFAULT_CUSTOM_BANNER: CustomBanner = {
  primary: "#581c87",
  secondary: "#0f172a",
  angle: 135,
  pattern: "stars",
};

export function customBannerGradient(
  banner: CustomBanner
): string {
  const valid = customBannerSchema.parse(banner);

  return `linear-gradient(${valid.angle}deg, ${valid.primary}, ${valid.secondary})`;
}
