import { afterEach, describe, expect, it, vi } from "vitest";
import { createLocalGuestDraw } from "./guest";
import type { Card } from "./cards";
import type { CustomTranscendanceCard } from "./transcendance-cards";

const cards: Card[] = Array.from({ length: 5 }, (_, i) => ({
  id: `test-${i}`,
  name: `Card ${i}`,
  title: "",
  description: "",
  rarity: "commune",
  sort_order: i,
  category: "shonen",
}));

const divineCards: Card[] = [
  ...cards,
  { ...cards[0]!, id: "test-mythic", name: "Mythic", rarity: "mythique" },
];

const exclusive: CustomTranscendanceCard = {
  id: "test-transcendance",
  name: "Test Transcendance",
  anime: "Test",
  image_url: "",
  pack_ids: ["shonen"],
  rarity: "Transcendance",
  series_number: "TEST-001",
};

describe("Divine booster draw engine", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["divin_1", 0.9991],
    ["divin_2", 0.9981],
    ["divin_3", 0.9951],
    ["divin_ultime", 0.9901],
  ] as const)("draws Transcendance with %s", (booster, roll) => {
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(roll);

    const draw = createLocalGuestDraw(
      divineCards, "shonen", 1, [exclusive], 0, booster
    );

    expect(draw).toHaveLength(5);
    expect(draw[0]?.customTranscendance).toBe(true);
    expect(draw[0]?.card.id).toBe(exclusive.id);
    expect(draw.some(item => item.card.rarity === "mythique" && !item.customTranscendance)).toBe(true);
  });

  it.each(["divin_1", "divin_2", "divin_3", "divin_ultime"] as const)(
    "guarantees a Mythic in every %s booster in x1, x5 and x10", (booster) => {
      vi.spyOn(Math, "random").mockReturnValue(0);
      for (const count of [1, 5, 10]) {
        const draw = createLocalGuestDraw(divineCards, "shonen", count, [], 0, booster);
        expect(draw).toHaveLength(count * 5);
        for (let b = 0; b < count; b++) {
          const pack = draw.slice(b * 5, b * 5 + 5);
          expect(new Set(pack.map(item => item.card.id)).size).toBe(5);
          expect(pack.filter(item => item.card.rarity === "mythique" && !item.customTranscendance)).toHaveLength(1);
        }
      }
    }
  );

  it("preserves a Transcendance in the fifth slot and upgrades an earlier card", () => {
    // Each of the first four rolls and its pool selection consumes two calls.
    const rng = vi.spyOn(Math, "random").mockReturnValue(0);
    for (let i = 0; i < 8; i++) rng.mockReturnValueOnce(0);
    rng.mockReturnValueOnce(0.9999);
    const draw = createLocalGuestDraw(divineCards, "shonen", 1, [exclusive], 0, "divin_1");
    expect(draw[4]?.card.id).toBe(exclusive.id);
    expect(draw[4]?.customTranscendance).toBe(true);
    expect(draw.slice(0, 4).some(item => item.card.rarity === "mythique")).toBe(true);
    expect(new Set(draw.map(item => item.card.id)).size).toBe(5);
  });

  it("preserves all five naturally drawn Transcendances", () => {
    const exclusives = Array.from({ length: 5 }, (_, i) => ({
      ...exclusive, id: `test-exclusive-${i}`, series_number: `TEST-EX-${i}`,
    }));
    const rng = vi.spyOn(Math, "random").mockReturnValue(0);
    for (let i = 0; i < 5; i++) {
      rng.mockReturnValueOnce(0.9999).mockReturnValueOnce(0);
    }
    const draw = createLocalGuestDraw(divineCards, "shonen", 1, exclusives, 0, "divin_ultime");
    expect(draw).toHaveLength(5);
    expect(draw.every(item => item.customTranscendance === true)).toBe(true);
    expect(new Set(draw.map(item => item.card.id)).size).toBe(5);
  });

  it("fails safely if a needed Mythic is unavailable", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(() => createLocalGuestDraw(cards, "shonen", 1, [], 0, "divin_1")).toThrow(/Mythique/);
  });

  it("does not give a new guarantee to a classic opening", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const draw = createLocalGuestDraw(divineCards, "shonen", 1, [], 0);
    expect(draw.every(item => item.card.rarity === "commune")).toBe(true);
  });

  it("protects the Duo pack from divine probabilities", () => {
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(0.9951);

    const draw = createLocalGuestDraw(
      cards, "duo", 1, [exclusive], 0, "divin_ultime"
    );

    expect(draw).toHaveLength(5);
    expect(draw.every(
      (card) => !card.customTranscendance
    )).toBe(true);
  });
});
