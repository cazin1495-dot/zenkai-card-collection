import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { drawMythicSeal } from "./mythic-seal";
import type { Card } from "./cards";

const card = (
  id: string,
  rarity: Card["rarity"]
): Card => ({
  id,
  name: id,
  title: "",
  description: "",
  rarity,
  sort_order: 0,
});

const catalog: Card[] = [
  card("common", "commune"),
  card("rare", "rare"),
  card("epic", "epique"),
  card("legendary", "legendaire"),
  card("mythic-a", "mythique"),
  card("mythic-b", "mythique"),
  card("duo", "duo"),
];

describe("Mythic seal", () => {
  afterEach(() => vi.restoreAllMocks());

  it("draws exactly one Mythic card", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const result = drawMythicSeal(catalog);

    expect(result.card.id).toBe("mythic-a");
    expect(result.card.rarity).toBe("mythique");
    expect(result.transcended).not.toBe(true);
    expect(result.customTranscendance).not.toBe(true);
  });

  it("can draw the last eligible Mythic card", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    expect(drawMythicSeal(catalog).card.id)
      .toBe("mythic-b");
  });

  it("ignores duplicate catalogue identities", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);

    const duplicated = [
      ...catalog,
      card("mythic-a", "mythique"),
    ];

    expect(drawMythicSeal(duplicated).card.id)
      .toBe("mythic-b");
  });

  it("rejects a catalogue without Mythic cards", () => {
    expect(() => drawMythicSeal(
      catalog.filter(c => c.rarity !== "mythique")
    )).toThrow();
  });

  it("rejects an empty catalogue", () => {
    expect(() => drawMythicSeal([])).toThrow();
  });

  it("creates distinct copy identifiers", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const first = drawMythicSeal(catalog);
    const second = drawMythicSeal(catalog);

    expect(first.card.id).toBe(second.card.id);
    expect(first.userCardId).not.toBe(second.userCardId);
  });
});

describe("Mythic seal catalogue protection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("excludes every dedicated Transcendance card", async () => {
    const {
      CUSTOM_TRANSCENDANCE_CARDS,
      customTranscendanceAsCard,
    } = await import("./transcendance-cards");

    const transcended = CUSTOM_TRANSCENDANCE_CARDS.map(
      customTranscendanceAsCard
    );

    expect(transcended.length).toBeGreaterThan(0);

    expect(() => drawMythicSeal(transcended)).toThrow();
  });

  it("never substitutes a Transcendance for a Mythic", async () => {
    const {
      CUSTOM_TRANSCENDANCE_CARDS,
      customTranscendanceAsCard,
    } = await import("./transcendance-cards");

    const transcended = CUSTOM_TRANSCENDANCE_CARDS.map(
      customTranscendanceAsCard
    );

    const valid = card("valid-mythic", "mythique");

    vi.spyOn(Math, "random").mockReturnValue(0.999);

    expect(drawMythicSeal([
      valid,
      ...transcended,
    ]).card.id).toBe(valid.id);
  });

  it("preserves standard Mythic Goku Black", () => {
    const gokuBlack: Card = {
      ...card("goku-black", "mythique"),
      name: "Goku Black",
    };

    const rose: Card = {
      ...card("goku-black-TR", "mythique"),
      name: "Goku Black Rosé",
      transcendance_series_number: "ZEN-002-TR",
    };

    vi.spyOn(Math, "random").mockReturnValue(0.999);

    expect(drawMythicSeal([
      gokuBlack, rose,
    ]).card.id).toBe("goku-black");
  });
});
