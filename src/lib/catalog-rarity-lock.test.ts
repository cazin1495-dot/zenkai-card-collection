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

  it("refuse une fausse rarete Duo sur une carte classique", () => {
    expect(applyCatalogRarityLock({
      ...card,
      rarity: "duo",
    }, {}).rarity).toBe("legendaire");
  });

  it("preserve une veritable carte Duo", () => {
    const duo: Card = {
      ...card,
      id: "duo-goku-vegeta",
      name: "Goku et Vegeta",
      rarity: "duo",
    };

    expect(applyCatalogRarityLock(duo, {}).rarity)
      .toBe("duo");
  });

  it("restaure la rarete Duo en cas de changement accidentel", () => {
    const duo: Card = {
      ...card,
      id: "duo-goku-vegeta",
      name: "Goku et Vegeta",
      rarity: "legendaire",
    };

    expect(normalizeCatalogCard(duo, {}).rarity)
      .toBe("duo");
  });
});
