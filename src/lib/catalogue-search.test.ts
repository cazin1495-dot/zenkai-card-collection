import { describe, expect, it } from "vitest";
import { searchKey, seriesSearchKeys } from "./catalogue-search";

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
