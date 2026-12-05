import { describe, it, expect } from "vitest";
import type { Card } from "./cards";
import {
  DISPLAY_CACHE_TTL,
  isCompleteDisplayCatalogue,
  readDisplaySnapshot,
} from "./catalogue-display-cache";

function card(id: string): Card {
  return {
    id,
    name: id,
    title: "Test",
    description: "",
    sort_order: 0,
    rarity: "rare",
    image_url: "/test.webp",
  };
}

const required = ["a", "b"];
const cards = [card("a"), card("b")];
const now = 100000000;

describe("Cache catalogue affichage", () => {
  it("autorise les nouveaux personnages", () => {
    expect(isCompleteDisplayCatalogue(
      [...cards, card("c")], required
    )).toBe(true);
  });

  it("refuse un catalogue incomplet", () => {
    expect(isCompleteDisplayCatalogue(
      [card("a")], required
    )).toBe(false);
  });

  it("refuse les identifiants en double", () => {
    expect(isCompleteDisplayCatalogue(
      [...cards, card("a")], required
    )).toBe(false);
  });

  it("refuse une rarete invalide", () => {
    expect(isCompleteDisplayCatalogue(
      [{ ...cards[0], rarity: "invalid" }, cards[1]],
      required
    )).toBe(false);
  });

  it("refuse une illustration manquante", () => {
    expect(isCompleteDisplayCatalogue(
      [{ ...cards[0], image_url: null }, cards[1]],
      required
    )).toBe(false);
  });

  it("accepte un cache valide", () => {
    expect(readDisplaySnapshot({
      version: 1,
      savedAt: now - 1000,
      cards,
    }, now, required)).toEqual(cards);
  });

  it("refuse les dates expirees ou futures", () => {
    for (const savedAt of [
      now - DISPLAY_CACHE_TTL,
      now + 1000,
    ]) {
      expect(readDisplaySnapshot({
        version: 1, savedAt, cards,
      }, now, required)).toBeUndefined();
    }
  });

  it("refuse les versions incompatibles et caches invalides", () => {
    expect(readDisplaySnapshot({
      version: 2, savedAt: now, cards,
    }, now, required)).toBeUndefined();

    expect(readDisplaySnapshot({
      version: 1, savedAt: now, cards: null,
    }, now, required)).toBeUndefined();
  });
});
