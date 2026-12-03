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
      cards, "shonen", 1, [exclusive], 0, booster
    );

    expect(draw).toHaveLength(5);
    expect(draw[0]?.customTranscendance).toBe(true);
    expect(draw[0]?.card.id).toBe(exclusive.id);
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
