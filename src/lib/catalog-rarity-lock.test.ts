import { describe, it, expect } from "vitest";
import catalogRarities from "./catalog-rarities.json";
import {
  CUSTOM_TRANSCENDANCE_CARDS,
  customTranscendanceAsCard,
} from "./transcendance-cards";
import {
  applyCatalogRarityLock,
  characterRarity,
  inPack,
  isCatalogRarityLocked,
  isTranscendanceCatalogCard,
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

  it("bloque une surcharge distante par ID", () => {
    expect(normalizeCatalogCard(card, {
      "pc5-chousou": "mythique",
    }).rarity).toBe("legendaire");
  });

  it("bloque une surcharge distante par nom", () => {
    expect(normalizeCatalogCard(card, {
      "name:chousou": "epique",
    }).rarity).toBe("legendaire");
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

  it("protege toutes les raretes historiques classiques et Duo", () => {
    for (const [id, rarity] of Object.entries(catalogRarities)) {
      expect(isCatalogRarityLocked(id)).toBe(true);

      if (rarity === "transcendance") continue;

      const incoming: Card = {
        ...card,
        id,
        rarity: rarity === "commune" ? "mythique" : "commune",
        popularity: 999999,
      };

      expect(applyCatalogRarityLock(incoming, {
        [id]: "epique",
        "name:chousou": "rare",
      }).rarity).toBe(rarity);
    }
  });

  it("protege les appels directs au moteur de rarete", () => {
    expect(characterRarity("Chousou", "commune", card.id, {
      [card.id]: "rare",
    })).toBe("legendaire");
  });

  it("ne contourne pas le registre avec des metadonnees speciales", () => {
    expect(normalizeCatalogCard({
      ...card,
      rarity: "commune",
      transcendance_series_number: "999",
    }, {}).rarity).toBe("legendaire");
  });

  it("conserve la rarete historique de la forme Emma", () => {
    const emma: Card = {
      ...card,
      id: "c5-emma-tr",
      name: "Emma",
      rarity: "mythique",
    };

    const normalized = normalizeCatalogCard(emma, {
      [emma.id]: "legendaire",
    });

    expect(normalized.rarity).toBe("commune");
    expect(isTranscendanceCatalogCard(normalized)).toBe(true);
  });

  it("reconnait toutes les Transcendances enregistrees par ID", () => {
    for (const [id, rarity] of Object.entries(catalogRarities)) {
      if (rarity !== "transcendance") continue;

      expect(isTranscendanceCatalogCard({
        id,
        name: "Nom temporaire",
        rarity: "commune",
      })).toBe(true);
    }
  });

  it("autorise une nouvelle carte Duo", () => {
    const fresh: Card = {
      ...card,
      id: "future-duo-protection-test",
      rarity: "duo",
    };

    expect(isCatalogRarityLocked(fresh.id)).toBe(false);
    expect(normalizeCatalogCard(fresh, {}).rarity).toBe("duo");
  });

  it("autorise une nouvelle Transcendance", () => {
    expect(isTranscendanceCatalogCard({
      id: "future-card-TR",
      rarity: "mythique",
    })).toBe(true);
  });

  it("protege toutes les identites contre des metadonnees incorrectes", () => {
    for (const [id, rarity] of Object.entries(catalogRarities)) {
      const expected =
        rarity === "transcendance" || id === "c5-emma-tr";

      expect(isTranscendanceCatalogCard({
        id,
        name: "Goku Ultra Instinct",
        rarity: "transcendance",
        transcendance_series_number: "FAUX-TR",
      }), id).toBe(expected);

      expect(isTranscendanceCatalogCard({
        id,
        name: "Nom temporaire",
        rarity: "commune",
      }), id).toBe(expected);
    }
  });

  it("conserve le catalogue dedie des Transcendances", () => {
    const officialIds = Object.entries(catalogRarities)
      .filter(([, rarity]) => rarity === "transcendance")
      .map(([id]) => id)
      .sort();

    const configuredIds = CUSTOM_TRANSCENDANCE_CARDS
      .map((entry) => entry.id)
      .sort();

    expect(configuredIds).toEqual(officialIds);

    for (const entry of CUSTOM_TRANSCENDANCE_CARDS) {
      expect(isTranscendanceCatalogCard(
        customTranscendanceAsCard(entry)
      )).toBe(true);
    }
  });

  it("protege les Duo contre une fausse identite Transcendance", () => {
    for (const [id, rarity] of Object.entries(catalogRarities)) {
      if (rarity !== "duo") continue;

      expect(isTranscendanceCatalogCard({
        id,
        name: "Goku Ultra Instinct",
        rarity: "transcendance",
        transcendance_series_number: "FAUX-TR",
      })).toBe(false);
    }
  });

  it("protege les nouvelles cartes sans bloquer les futurs ajouts", () => {
    expect(isTranscendanceCatalogCard({
      id: "future-standard-card",
      name: "Personnage classique",
      rarity: "rare",
    })).toBe(false);

    expect(isTranscendanceCatalogCard({
      id: "future-exclusive-TR",
      name: "Nouvelle forme",
      rarity: "mythique",
    })).toBe(true);
  });

  it("ignore les faux numeros Transcendance dans le booster Duo", () => {
    const standard: Card = {
      ...card,
      rarity: "legendaire",
      transcendance_series_number: "FAUX-TR",
    };

    const duo: Card = {
      ...card,
      id: "duo-goku-vegeta",
      rarity: "duo",
      transcendance_series_number: "FAUX-TR",
    };

    const exclusive: Card = {
      ...card,
      id: "goku-ui-transcendance",
      rarity: "mythique",
    };

    const emma: Card = {
      ...card,
      id: "c5-emma-tr",
      rarity: "commune",
    };

    expect(inPack(standard, "duo")).toBe(true);
    expect(inPack(duo, "duo")).toBe(true);
    expect(inPack(duo, "shonen")).toBe(false);
    expect(inPack(exclusive, "duo")).toBe(false);
    expect(inPack(emma, "duo")).toBe(false);
  });

  it("conserve la protection des nouvelles Transcendances", () => {
    const future: Card = {
      ...card,
      id: "future-exclusive-test",
      rarity: "mythique",
      transcendance_series_number: "ZEN-031-TR",
    };

    expect(inPack(future, "duo")).toBe(false);
  });
});
