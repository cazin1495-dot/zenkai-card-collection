import { afterEach, describe, expect, it, vi } from "vitest";
import { drawPackCards } from "./guest";
import { PITY_LIMIT, type Card } from "./cards";
import {
  meetsRewardGuarantee,
  isGuaranteedBooster,
} from "./reward-boosters";

const catalog: Card[] = (
  ["commune", "non_commune", "rare", "epique",
   "legendaire", "mythique"] as const
).flatMap((rarity) =>
  Array.from({ length: 10 }, (_, i) => ({
    id: `${rarity}-${i}`,
    name: `${rarity} ${i}`,
    title: "",
    description: "",
    rarity,
    sort_order: i,
    category: "shonen",
  }))
);

describe("Guaranteed reward boosters", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["rare", "epique", "legendaire"] as const)(
    "guarantees the minimum rarity for %s",
    (booster) => {
      vi.spyOn(Math, "random").mockReturnValue(0);

      const result = drawPackCards(
        catalog, "shonen", 1, [], 0,
        undefined, booster
      );

      expect(result).toHaveLength(5);

      expect(result.slice(0, 4).every(
        item => item.card.rarity === "commune"
      )).toBe(true);

      expect(result[4]?.card.rarity).toBe(booster);

      expect(new Set(
        result.map(item => item.card.id)
      ).size).toBe(5);
    }
  );

  it.each(["rare", "epique", "legendaire"] as const)(
    "preserves naturally drawn Mythic cards for %s",
    (booster) => {
      vi.spyOn(Math, "random").mockReturnValue(0.998);

      const result = drawPackCards(
        catalog, "shonen", 1, [], 0,
        undefined, booster
      );

      expect(result).toHaveLength(5);
      expect(result.every(
        item => item.card.rarity === "mythique"
      )).toBe(true);
    }
  );

  it.each(["rare", "epique", "legendaire"] as const)(
    "respects Mythic pity for %s",
    (booster) => {
      vi.spyOn(Math, "random").mockReturnValue(0);

      const result = drawPackCards(
        catalog, "shonen", 1, [],
        PITY_LIMIT - 1, undefined, booster
      );

      expect(result).toHaveLength(5);
      expect(result[4]?.card.rarity).toBe("mythique");
    }
  );

  it.each(["rare", "epique", "legendaire"] as const)(
    "guarantees each individual booster in a x5 %s opening",
    (booster) => {
      vi.spyOn(Math, "random").mockReturnValue(0);

      const result = drawPackCards(
        catalog, "shonen", 5, [], 0,
        undefined, booster
      );

      expect(result).toHaveLength(25);

      for (let i = 0; i < 5; i++) {
        const batch = result.slice(i * 5, i * 5 + 5);

        expect(batch.some(
          item => meetsRewardGuarantee(item, booster)
        )).toBe(true);

        expect(new Set(
          batch.map(item => item.card.id)
        ).size).toBe(5);
      }
    }
  );

  it("uses a higher rarity if the minimum rarity is unavailable", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const reduced = catalog.filter(
      card => card.rarity !== "legendaire"
    );

    const result = drawPackCards(
      reduced, "shonen", 1, [], 0,
      undefined, "legendaire"
    );

    expect(result[4]?.card.rarity).toBe("mythique");
  });

  it("rejects a draw when the guarantee cannot be satisfied", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const commonOnly = catalog.filter(
      card => card.rarity === "commune"
    );

    expect(() => drawPackCards(
      commonOnly, "shonen", 1, [], 0,
      undefined, "legendaire"
    )).toThrow();
  });

  it("does not apply guarantees to unsupported rewards", () => {
    expect(isGuaranteedBooster("classique")).toBe(false);
    expect(isGuaranteedBooster("divin_1")).toBe(false);
    expect(isGuaranteedBooster("sceau_mythique")).toBe(false);
    expect(isGuaranteedBooster("duo")).toBe(false);
    expect(isGuaranteedBooster(undefined)).toBe(false);
  });
});
