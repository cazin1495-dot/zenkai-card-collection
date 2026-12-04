import { describe, it, expect } from "vitest";
import {
  applyCatalogRarityLock,
  normalizeCatalogCard,
  type Card,
} from "./cards";

const card: Card = {
  id: "pc5-chousou",
  name: "Chousou",
  title: "Choso",
  description: "",
  sort_order: 0,
  rarity: "mythique",
};

describe("Verrouillage permanent des raretes", () => {
  it("protege la rarete enregistree", () => {
    expect(normalizeCatalogCard(card, {}).rarity)
      .toBe("legendaire");
  });

  it("resiste aux changements automatiques", () => {
    expect(normalizeCatalogCard({
      ...card,
      rarity: "commune",
      popularity: 999999,
    }, {}).rarity).toBe("legendaire");
  });

  it("autorise une modification administrative par ID", () => {
    expect(normalizeCatalogCard(card, {
      "pc5-chousou": "mythique",
    }).rarity).toBe("mythique");
  });

  it("autorise une modification administrative par nom", () => {
    expect(normalizeCatalogCard(card, {
      "name:chousou": "epique",
    }).rarity).toBe("epique");
  });

  it("autorise les nouvelles cartes", () => {
    const fresh: Card = {
      ...card,
      id: "future-card-test",
      name: "Zenkai Test Unknown",
      rarity: "rare",
    };

    expect(applyCatalogRarityLock(fresh, {})).toEqual(fresh);
    expect(normalizeCatalogCard(fresh, {}).rarity).toBe("rare");
  });

  it("preserve la rarete Duo", () => {
    expect(applyCatalogRarityLock({
      ...card,
      rarity: "duo",
    }, {}).rarity).toBe("duo");
  });
});
