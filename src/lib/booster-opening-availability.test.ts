import { describe, expect, it } from "vitest";
import { openingAvailability, openingDisabled, matchesPendingOpening, openingFailureMessage } from "./booster-opening-availability";

const base = { beta2: true, unavailable: false, free: 3, bonus: 17, zen: 1000, rewards: { rare: 2 }, price: 0, count: 1, category: "shonen", useBonus: false };
const issue = (overrides: Partial<typeof base> = {}) => openingAvailability({ ...base, ...overrides });

describe("Disponibilite des ouvertures Beta2", () => {
  it.each([5, 10])("bloque x%s gratuits avec seulement 3 boosters", count => {
    expect(issue({ count })).toContain("gratuits insuffisant");
    expect(openingDisabled(true, false, issue({ count }))).toBe(true);
  });
  it.each([1, 5, 10])("autorise x%s gratuits avec le stock exact", count => {
    expect(issue({ count, free: count })).toBeNull();
  });
  it("autorise x10 bonus sans stock gratuit", () => expect(issue({ count: 10, free: 0, useBonus: true })).toBeNull());
  it("ne melange pas les stocks", () => expect(issue({ count: 5, free: 15, bonus: 2, useBonus: true })).toContain("bonus insuffisant"));
  it("bloque un achat Duo trop cher", () => expect(issue({ count: 5, category: "duo", price: 250 })).toContain("1250 Zen"));
  it("autorise un achat Zenkai au solde exact", () => expect(issue({ count: 10, category: "zenkai", price: 500, zen: 5000 })).toBeNull());
  it("controle les recompenses", () => expect(issue({ count: 5, category: "reward:rare" })).toContain("récompenses insuffisant"));
  it("bloque les ressources indisponibles", () => expect(issue({ unavailable: true })).toContain("indisponible"));
  it("preserve le mode invite", () => { expect(issue({ beta2: false, unavailable: true })).toBeNull(); expect(openingDisabled(false, true, "erreur")).toBe(false); });
  it("bloque un nouveau tirage pendant une reprise", () => expect(openingDisabled(true, true, null)).toBe(true));
  it("reconnait une reprise identique meme si le stock est epuise", () => {
    const pending = { pack: "shonen", count: 10, reward: null, useBonus: true };
    expect(issue({ count: 10, bonus: 0, useBonus: true })).not.toBeNull();
    expect(matchesPendingOpening(pending, "shonen", 10, null, true)).toBe(true);
    expect(matchesPendingOpening(pending, "shonen", 5, null, true)).toBe(false);
    expect(matchesPendingOpening(pending, "shonen", 10, null, false)).toBe(false);
    expect(matchesPendingOpening(pending, "duo", 10, null, true)).toBe(false);
    expect(matchesPendingOpening(pending, "shonen", 10, "rare", true)).toBe(false);
  });
  it.each([
    ["Stock de recompenses insuffisant", "Stock de récompenses insuffisant."],
    ["Solde Zen insuffisant", "Solde Zen insuffisant."],
    ["Stock bonus insuffisant", "Stock de boosters bonus insuffisant."],
    ["Stock de boosters insuffisant", "Stock de boosters gratuits insuffisant."],
  ])("traduit le refus serveur %s", (message, expected) => expect(openingFailureMessage({ code: "P0001", message })).toBe(expected));
  it("conserve le message de reprise en cas de panne inconnue", () => expect(openingFailureMessage(new Error("network"))).toContain("sans double débit"));
});
