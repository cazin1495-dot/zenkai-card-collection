import { describe, it, expect, vi } from "vitest";
import { type Card, type BaseRarity } from "./cards";
import { drawPackCards } from "./guest";
import { getPackDropRate } from "./pack-drop-rates";
import {
  CUSTOM_TRANSCENDANCE_CARDS,
  type CustomTranscendanceCard,
} from "./transcendance-cards";

const rarities: BaseRarity[] = [
  "commune", "non_commune", "rare", "epique",
  "legendaire", "mythique", "transcendance", "duo",
];

describe("Probabilites selon les cartes disponibles", () => {
  it.each(["shojo", "sport"] as const)(
    "redistribue le taux Transcendance dans %s",
    pack => {
      expect(getPackDropRate("transcendance", pack)).toBe(0);
      expect(getPackDropRate("mythique", pack)).toBe(0.37);

      expect(rarities.reduce(
        (sum, rarity) => sum + getPackDropRate(rarity, pack),
        0
      )).toBeCloseTo(100);
    }
  );

  it.each(["shojo", "sport"] as const)(
    "reactive automatiquement le taux dans %s",
    pack => {
      const future: CustomTranscendanceCard = {
        ...CUSTOM_TRANSCENDANCE_CARDS[0]!,
        id: `future-tr-${pack}`,
        pack_ids: [pack],
      };

      expect(getPackDropRate(
        "transcendance", pack, [future]
      )).toBe(0.02);

      expect(getPackDropRate(
        "mythique", pack, [future]
      )).toBe(0.35);
    }
  );

  it.each(["shojo", "sport"] as const)(
    "remplace un tirage Transcendance par une Mythique dans %s",
    pack => {
      const cards: Card[] = Array.from({ length: 5 }, (_, i) => ({
        id: `test-${pack}-${i}`,
        name: `Test ${i}`,
        title: "",
        description: "",
        sort_order: i,
        category: pack,
        rarity: "mythique",
      }));

      const random = vi.spyOn(Math, "random")
        .mockReturnValue(0.9999);

      try {
        const pulled = drawPackCards(cards, pack, 1);

        expect(pulled).toHaveLength(5);
        expect(pulled.every(entry =>
          entry.card.rarity === "mythique" &&
          !entry.customTranscendance
        )).toBe(true);
      } finally {
        random.mockRestore();
      }
    }
  );

  it("conserve les taux du Shonen", () => {
    expect(getPackDropRate("transcendance", "shonen")).toBe(0.02);
    expect(getPackDropRate("mythique", "shonen")).toBe(0.35);
  });

  it("conserve les taux du Zenkai", () => {
    expect(getPackDropRate("transcendance", "zenkai")).toBe(0.1);
    expect(getPackDropRate("mythique", "zenkai")).toBe(0.7);
  });

  it("conserve les taux du Duo", () => {
    expect(getPackDropRate("transcendance", "duo")).toBe(0);
    expect(getPackDropRate("duo", "duo")).toBe(0.1);
    expect(getPackDropRate("mythique", "duo")).toBe(0.7);
  });
});
