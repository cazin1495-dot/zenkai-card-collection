import { describe, expect, it } from "vitest";
import {
  divineDropRates,
  divineRarityFromRoll,
} from "./divine-boosters";

describe("Divine booster probabilities", () => {
  it.each([
    ["divin_1", 0.1],
    ["divin_2", 0.2],
    ["divin_3", 0.5],
    ["divin_ultime", 1],
  ] as const)("validates %s probabilities", (booster, rate) => {
    const rates = divineDropRates(booster);

    expect(rates.transcendance).toBe(rate);
    expect(rates.mythique).toBe(0.35);
    expect(rates.duo).toBe(0);

    expect(
      Object.values(rates).reduce((a, b) => a + b, 0)
    ).toBeCloseTo(100, 8);

    expect(
      divineRarityFromRoll(100 - rate, booster)
    ).toBe("transcendance");

    expect(
      divineRarityFromRoll(100 - rate - 0.0001, booster)
    ).toBe("mythique");

    expect(
      divineRarityFromRoll(0, booster)
    ).toBe("commune");
  });
});
