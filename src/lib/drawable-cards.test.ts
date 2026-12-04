import { afterEach, describe, expect, it, vi } from "vitest";
import { CARDS_PER_BOOSTER, inPack, rarityFromRoll, type Card } from "./cards";
import { isDrawableCard, RETIRED_DRAW_CARD_IDS } from "./drawable-cards";
import { drawPackCards } from "./guest";

afterEach(() => vi.restoreAllMocks());

const active = Array.from(
  { length: CARDS_PER_BOOSTER },
  (_, i) => ({
    id: `test-active-${i}`,
    name: `Test ${i}`,
    rarity: "commune",
    category: "shonen",
    role: "protagoniste",
  }) as Card
);

const retired = {
  ...active[0]!,
  id: "al-600",
  name: "Zodd",
};

describe("Historical duplicate exclusion", () => {
  it("preserves collection membership", () => {
    expect(RETIRED_DRAW_CARD_IDS.size).toBe(53);
    expect(isDrawableCard(retired)).toBe(false);
    expect(inPack(retired, "shonen")).toBe(true);
    expect(isDrawableCard({ id: "r6-zodd" })).toBe(true);
  });

  it.each(["commune", "transcendance"] as const)(
    "excludes retired cards during %s rolls",
    (rarity) => {
      const roll = Array.from(
        { length: 10000 },
        (_, i) => i / 100 + 0.005
      ).find(r => rarityFromRoll(r, "shonen") === rarity);

      expect(roll).toBeDefined();

      vi.spyOn(Math, "random").mockReturnValue(roll! / 100);

      const drawn = drawPackCards(
        [retired, ...active], "shonen", 1, []
      );

      expect(drawn).toHaveLength(CARDS_PER_BOOSTER);
      expect(drawn.every(item => isDrawableCard(item.card))).toBe(true);
      expect(new Set(drawn.map(item => item.card.id)).size)
        .toBe(CARDS_PER_BOOSTER);
    }
  );

  it("does not use retired cards to fill an insufficient pool", () => {
    expect(
      drawPackCards([retired, ...active.slice(1)], "shonen", 1, [])
    ).toEqual([]);
  });
});
