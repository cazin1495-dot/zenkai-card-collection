import { describe, expect, it } from "vitest";
import {
  duoPopularity,
  marketTargetPrice,
  nextDailyMarketPrice,
} from "./market-valuation";

const stats = {
  basePrice: 30000,
  uniqueOwners: 0,
  activePlayers: 1000,
  floorPrice: 5000,
};

describe("ZENKAI - Bourse dynamique", () => {
  it("combine la popularite des deux personnages", () => {
    expect(duoPopularity(95, 85)).toBe(90);
    expect(duoPopularity(85, 95)).toBe(90);
  });

  it("refuse une popularite invalide", () => {
    expect(() => duoPopularity(120, 80)).toThrow();
  });

  it("conserve le prix maximal sans proprietaire", () => {
    expect(marketTargetPrice(stats)).toBe(30000);
  });

  it("diminue la cote avec le nombre de proprietaires", () => {
    const rare = marketTargetPrice({
      ...stats, uniqueOwners: 5,
    });

    const common = marketTargetPrice({
      ...stats, uniqueOwners: 500,
    });

    expect(rare).toBeGreaterThan(common);
  });

  it("respecte le prix plancher", () => {
    expect(marketTargetPrice({
      ...stats,
      floorPrice: 10000,
      uniqueOwners: 1000,
    })).toBe(10000);
  });

  it("limite la baisse quotidienne a 10 pour cent", () => {
    expect(nextDailyMarketPrice({
      ...stats, uniqueOwners: 1000,
    }, 30000)).toBe(27000);
  });

  it("limite la hausse quotidienne a 10 pour cent", () => {
    expect(nextDailyMarketPrice(stats, 10000))
      .toBe(11000);
  });

  it("stabilise les prix pendant le lancement", () => {
    expect(marketTargetPrice({
      ...stats,
      uniqueOwners: 1,
      activePlayers: 1,
    })).toBeGreaterThan(28000);
  });

  it("fonctionne avec les cartes classiques", () => {
    expect(nextDailyMarketPrice({
      basePrice: 100,
      uniqueOwners: 500,
      activePlayers: 1000,
    }, 100)).toBe(90);
  });

  it("refuse les statistiques impossibles", () => {
    expect(() => marketTargetPrice({
      ...stats, uniqueOwners: 1001,
    })).toThrow();
  });

  it("initialise la cote au prix de lancement", () => {
    expect(nextDailyMarketPrice({
      ...stats, uniqueOwners: 100,
    })).toBe(30000);
  });
});
