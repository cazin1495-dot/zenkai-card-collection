import { describe, expect, it } from "vitest";
import {
  BANNER_PALETTE,
  DEFAULT_CUSTOM_BANNER,
  customBannerSchema,
  customBannerGradient,
} from "./profile-banner";

describe("Custom profile banner", () => {
  it("contains ten unique colors", () => {
    expect(BANNER_PALETTE).toHaveLength(10);
    expect(new Set(BANNER_PALETTE).size).toBe(10);
  });

  it("accepts the default configuration", () => {
    expect(customBannerSchema.parse(
      DEFAULT_CUSTOM_BANNER
    )).toEqual(DEFAULT_CUSTOM_BANNER);
  });

  it("generates the default gradient", () => {
    expect(customBannerGradient(
      DEFAULT_CUSTOM_BANNER
    )).toBe(
      "linear-gradient(135deg, #581c87, #0f172a)"
    );
  });

  it("accepts all 1200 supported combinations", () => {
    let count = 0;

    for (const primary of BANNER_PALETTE) {
      for (const secondary of BANNER_PALETTE) {
        for (const angle of [90, 135, 180] as const) {
          for (const pattern of [
            "none", "stars", "energy", "geometry",
          ] as const) {
            expect(customBannerSchema.safeParse({
              primary,
              secondary,
              angle,
              pattern,
            }).success).toBe(true);

            count++;
          }
        }
      }
    }

    expect(count).toBe(1200);
  });

  it.each([
    { primary: "#ffffff" },
    { secondary: "transparent" },
    { primary: "url(https://example.com/image)" },
    { angle: 360 },
    { angle: "135" },
    { pattern: "unknown" },
    { extra: true },
  ])("rejects invalid configuration %j", (invalid) => {
    expect(customBannerSchema.safeParse({
      ...DEFAULT_CUSTOM_BANNER,
      ...invalid,
    }).success).toBe(false);
  });
});
