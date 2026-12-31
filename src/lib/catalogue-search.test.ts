import { describe, expect, it } from "vitest";
import { searchKey, seriesSearchKeys, createCatalogueSearch } from "./catalogue-search";

describe("catalogue search", () => {
  it.each([
    ["hell's paradise", "hells paradise"],
    ["Hell’s Paradise", "hells paradise"],
    ["HELLS PARADISE", "hells paradise"],
    ["Hell‘s Paradise", "hells paradise"],
    ["NANA", "nana"],
    ["Nana", "nana"],
    ["Zeke Jäger", "zeke jager"],
    ["  Attack   on Titan  ", "attack on titan"],
    ["", ""],
  ])("normalizes %s", (input, expected) => {
    expect(searchKey(input)).toBe(expected);
  });

  it.each([
    "SNK",
    "AOT",
    "Attack on Titan",
    "Shingeki no Kyojin",
    "Attaque des titans",
    "L’Attaque des Titans",
  ])("finds SNK with %s", (query) => {
    expect(
      seriesSearchKeys("L'Attaque des Titans")
        .some(key => key.includes(searchKey(query)))
    ).toBe(true);
  });

  it.each([
    "hell's paradise",
    "Hell’s Paradise",
    "hells paradise",
    "Jigokuraku",
  ])("finds Hell's Paradise with %s", (query) => {
    expect(
      seriesSearchKeys("Hell’s Paradise")
        .some(key => key.includes(searchKey(query)))
    ).toBe(true);
  });

  it("finds NANA regardless of case", () => {
    expect(seriesSearchKeys("NANA")).toContain(searchKey("nana"));
  });

  it("does not give unrelated series SNK aliases", () => {
    expect(seriesSearchKeys("One Piece")).not.toContain("snk");
  });

  it("preserves unrelated series", () => {
    expect(seriesSearchKeys("One Piece")).toEqual(["one piece"]);
  });

  it("supports any series name", () => {
    expect(seriesSearchKeys("constructor")).toEqual(["constructor"]);
  });

  it("does not modify the original series", () => {
    const series = "Hell’s Paradise";
    seriesSearchKeys(series);
    expect(series).toBe("Hell’s Paradise");
  });
});

describe("Recherche par serie prioritaire", () => {
  const cards = [
    { series: "Nana", name: "Nana Osaki" },
    { series: "NANA", name: "Ren Honjo" },
    { series: "Banana Fish", name: "Ash Lynx" },
    { series: "Jujutsu Kaisen", name: "Kento Nanami" },
    { series: "L'Attaque des Titans", name: "Eren" },
    { series: "Attack on Titan", name: "Mikasa" },
    { series: "Shingeki no Kyojin", name: "Levi" },
    { series: "Hell’s Paradise", name: "Gabimaru" },
    { series: "Jigokuraku", name: "Sagiri" },
    { series: "Dragon Ball", name: "Son Goku" },
  ];

  function find(query: string) {
    const matches = createCatalogueSearch(
      query, cards.map(card => card.series)
    );
    return cards.filter(card =>
      matches(card.series, card.name)
    ).map(card => card.name);
  }

  it.each([
    "SNK", "AOT", "Attack on Titan",
    "Attaque des Titans", "Shingeki no Kyojin",
  ])("returns identical cards for %s", query => {
    expect(find(query)).toEqual(["Eren", "Mikasa", "Levi"]);
  });

  it.each([
    "Hell's Paradise", "Hell’s Paradise",
    "Hells Paradise", "Jigokuraku",
  ])("returns identical cards for %s", query => {
    expect(find(query)).toEqual(["Gabimaru", "Sagiri"]);
  });

  it.each(["Nana", "NANA", "nana"])(
    "excludes unrelated cards for %s", query => {
      expect(find(query)).toEqual(["Nana Osaki", "Ren Honjo"]);
    }
  );

  it("preserves character search", () => {
    expect(find("Nanami")).toEqual(["Kento Nanami"]);
    expect(find("Goku")).toEqual(["Son Goku"]);
  });

  it("preserves partial series search", () => {
    expect(find("Dragon")).toEqual(["Son Goku"]);
  });

  it("preserves empty search", () => {
    expect(find("")).toHaveLength(cards.length);
  });
});

describe("Recherche independante des packs", () => {
  it("excludes unrelated characters when the series is absent from the pack", () => {
    const matches = createCatalogueSearch("Nana", [
      "NANA", "Jujutsu Kaisen", "Banana Fish",
    ]);
    expect(matches("Jujutsu Kaisen", "Kento Nanami")).toBe(false);
    expect(matches("Banana Fish", "Ash Lynx")).toBe(false);
    expect(matches("NANA", "Nana Osaki")).toBe(true);
  });

  it("recognizes future series without adding manual aliases", () => {
    const matches = createCatalogueSearch("Nouvel Anime", [
      "Nouvel Anime", "Autre Anime",
    ]);
    expect(matches("Nouvel Anime", "Personnage")).toBe(true);
    expect(matches("Autre Anime", "Nouvel Anime Hero")).toBe(false);
  });

  it("recognizes aliases even when the series is absent", () => {
    const matches = createCatalogueSearch("AOT", ["One Piece"]);
    expect(matches("One Piece", "AOT")).toBe(false);
  });
});

describe("Recherche apres apostrophe", () => {
  it.each(["L'Épopée", "L’Épopée"])(
    "finds a series after an apostrophe: %s", series => {
      const matches = createCatalogueSearch("EPOPEE", [series]);
      expect(matches(series, "Éowyn")).toBe(true);
    }
  );

  it("does not reintroduce the Goku regression", () => {
    const matches = createCatalogueSearch("Goku", [
      "Jigokuraku", "Dragon Ball",
    ]);
    expect(matches("Jigokuraku", "Gabimaru")).toBe(false);
    expect(matches("Dragon Ball", "Son Goku")).toBe(true);
  });
});

describe("Kingdom Hearts", () => {
  it.each(["KH", "kh", "Kingdom Hearts"])("finds only the Kingdom Hearts series with %s", query => {
    const matches = createCatalogueSearch(query, ["Kingdom Hearts", "The Fragrant Flower Blooms with Dignity"]);
    expect(matches("Kingdom Hearts", "Sora")).toBe(true);
    expect(matches("The Fragrant Flower Blooms with Dignity", "KH-Sora")).toBe(false);
  });
});

describe("Black Butler", () => {
  it.each(["Black Butler", "Kuroshitsuji"])("finds only Black Butler with %s", query => {
    const matches = createCatalogueSearch(query, ["Black Butler", "Naruto"]);
    expect(matches("Black Butler", "Haku")).toBe(true);
    expect(matches("Naruto", "Haku")).toBe(false);
  });
});

describe("Touken Ranbu", () => {
  it.each(["Touken Ranbu", "Tōken Ranbu", "Touken Ranbu Online", "刀剣乱舞"])("finds only Touken Ranbu with %s", query => {
    const matches = createCatalogueSearch(query, ["Touken Ranbu", "Naruto"]);
    expect(matches("Touken Ranbu", "Mikazuki Munechika")).toBe(true);
    expect(matches("Naruto", "Touken Ranbu")).toBe(false);
  });
});

describe("Professeur Layton", () => {
  it.each(["Professeur Layton", "Professor Layton", "Layton"])("finds only Layton with %s", query => {
    const matches = createCatalogueSearch(query, ["Professeur Layton", "Naruto"]);
    expect(matches("Professeur Layton", "Luke Triton")).toBe(true);
    expect(matches("Naruto", "Layton")).toBe(false);
  });
});
