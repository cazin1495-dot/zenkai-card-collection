import { describe, it, expect } from "vitest";
import { christmasShopAllowed } from "./christmas-availability";

describe("Disponibilite de la boutique Noel", () => {
  it("autorise le developpement", () => {
    expect(christmasShopAllowed(true, undefined)).toBe(true);
  });

  it("ferme la production par defaut", () => {
    expect(christmasShopAllowed(false, undefined)).toBe(false);
  });

  it("autorise une activation explicite", () => {
    expect(christmasShopAllowed(false, "true")).toBe(true);
  });

  it("autorise la fermeture volontaire", () => {
    expect(christmasShopAllowed(false, "false")).toBe(false);
  });

  it("refuse les configurations invalides", () => {
    for (const value of ["", "1", "yes", true, null]) {
      expect(christmasShopAllowed(false, value)).toBe(false);
    }
  });
});
