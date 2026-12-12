import {
  resolveTranscendanceMember,
  TRANSCENDANCE_MARKET_MEMBERS,
} from "./transcendance-market-members";
import { DUO_CARDS } from "./duo-cards";
import {
  DUO_MARKET_MEMBERS,
  resolveDuoMembers,
} from "./duo-market-members";

import {
  CUSTOM_TRANSCENDANCE_CARDS,
  customTranscendanceAsCard,
} from "./transcendance-cards";
import { describe, expect, it } from "vitest";
import { getCardMarketPrice, type Card } from "./cards";
import {
  getMarketReferencePrice,
  marketPopularityScore,
} from "./market-reference";

function character(
  id: string,
  popularity: number,
  rarity: Card["rarity"] = "rare",
): Card {
  return {
    id,
    name: id,
    title: "",
    description: "",
    rarity,
    sort_order: 0,
    popularity,
  };
}

describe("ZENKAI - Prix de reference", () => {
  const a = character("personnage-a", 70000);
  const b = character("personnage-b", 10000);
  const duo = character("duo-test", 0, "duo");
  const tr = customTranscendanceAsCard(
    CUSTOM_TRANSCENDANCE_CARDS.find(
      card => card.id === "trans-deku"
    )!
  );

  it("conserve le prix des cartes classiques", () => {
    expect(getMarketReferencePrice(a))
      .toBe(getCardMarketPrice(a));
  });

  it("normalise la popularite", () => {
    expect(marketPopularityScore(a)).toBeCloseTo(100);
  });

  it("utilise les deux personnages du Duo", () => {
    const high = character("personnage-c", 70000);

    expect(getMarketReferencePrice(duo, {
      duoMembers: [a, high],
    })).toBe(24000);

    expect(getMarketReferencePrice(duo, {
      duoMembers: [a, b],
    })).toBeLessThan(24000);
  });

  it("ne depend pas de l'ordre des personnages", () => {
    expect(getMarketReferencePrice(duo, {
      duoMembers: [a, b],
    })).toBe(getMarketReferencePrice(duo, {
      duoMembers: [b, a],
    }));
  });

  it("refuse un Duo sans ses deux personnages", () => {
    expect(getMarketReferencePrice(duo)).toBeNull();
  });

  it("refuse une popularite inconnue", () => {
    const unknown = character("inconnu", 0);

    expect(getMarketReferencePrice(duo, {
      duoMembers: [a, unknown],
    })).toBeNull();
  });

  it("valorise une Transcendance selon sa popularite", () => {
    expect(getMarketReferencePrice(tr, {
      character: a,
    })).toBe(30000);

    expect(getMarketReferencePrice(tr, {
      character: b,
    })).toBeLessThan(30000);
  });

  it("valorise la rarete d'origine des evolutions", () => {
    const mythic = getMarketReferencePrice({
      ...a, rarity: "mythique",
    }, {
      transcended: true,
    });

    const common = getMarketReferencePrice({
      ...a, rarity: "commune",
    }, {
      transcended: true,
    });

    if (mythic === null || common === null) {
      throw new Error("Prix de reference manquant");
    }

    expect(mythic).toBeGreaterThan(common);
  });
});


describe("ZENKAI - Liaison automatique Duo", () => {
  it("associe deux personnages a chaque Duo", () => {
    for (const card of DUO_CARDS) {
      const members = DUO_MARKET_MEMBERS[card.id];

      expect(members).toBeDefined();
      expect(members).toHaveLength(2);
      expect(members?.[0]).not.toBe(members?.[1]);
    }
  });

  it("utilise Son Goku et non Goku Black", () => {
    expect(
      DUO_MARKET_MEMBERS["duo-goku-vegeta"]
    ).toEqual(["al-246", "al-913"]);
  });

  it("retrouve automatiquement les deux membres", () => {
    const goku = character("al-246", 70000);
    const vegeta = character("al-913", 70000);

    expect(resolveDuoMembers(
      "duo-goku-vegeta",
      [goku, vegeta]
    )).toEqual([goku, vegeta]);
  });

  it("calcule le prix depuis le catalogue", () => {
    const duo = DUO_CARDS.find(
      card => card.id === "duo-goku-vegeta"
    )!;

    expect(getMarketReferencePrice(duo, {
      catalog: [
        character("al-246", 70000),
        character("al-913", 70000),
      ],
    })).toBe(24000);
  });

  it("ne fabrique pas un prix si un membre manque", () => {
    const duo = DUO_CARDS.find(
      card => card.id === "duo-goku-vegeta"
    )!;

    expect(getMarketReferencePrice(duo, {
      catalog: [character("al-246", 70000)],
    })).toBeNull();
  });
});


describe("ZENKAI - Popularite des personnages iconiques", () => {
  it.each([
    ["al-40", "Luffy Monkey"],
    ["al-62", "Zoro Roronoa"],
    ["al-127691", "Satoru Gojou"],
    ["al-88892", "Katsuki Bakugou"],
  ])("reconnait le personnage iconique %s", (id, name) => {
    const card = {
      ...character(id, 1000),
      name,
    };

    expect(marketPopularityScore(card))
      .toBeGreaterThan(80);
  });

  it("ne modifie pas le prix classique", () => {
    const card = {
      ...character("al-40", 36139),
      name: "Luffy Monkey",
    };

    expect(getMarketReferencePrice(card))
      .toBe(getCardMarketPrice(card));
  });
});


describe("ZENKAI - Liaison des Transcendances", () => {
  it("associe chaque exclusive a son personnage", () => {
    for (const card of CUSTOM_TRANSCENDANCE_CARDS) {
      const standalone = [
        "broly-full-power-transcendance",
        "derieri-energie-demoniaque-transcendance",
        "vegetto-blue-transcendance",
        "gogeta-film-z-transcendance",
      ].includes(card.id);
      if (standalone) {
        expect(TRANSCENDANCE_MARKET_MEMBERS[card.id]).toBeUndefined();
      } else {
        expect(TRANSCENDANCE_MARKET_MEMBERS[card.id]).toBeDefined();
      }
    }
  });

  it("distingue Goku et Goku Black", () => {
    expect(
      TRANSCENDANCE_MARKET_MEMBERS[
        "goku-ui-transcendance"
      ]
    ).toBe("al-246");

    expect(
      TRANSCENDANCE_MARKET_MEMBERS[
        "goku-black-rose-transcendance"
      ]
    ).toBe("al-126199");
  });

  it("retrouve le personnage original", () => {
    const original = character("al-127691", 39342);

    expect(resolveTranscendanceMember(
      "gojo-satoru-TR",
      [original]
    )).toEqual(original);
  });

  it("calcule le prix depuis le catalogue", () => {
    const tr = customTranscendanceAsCard(
      CUSTOM_TRANSCENDANCE_CARDS.find(
        c => c.id === "gojo-satoru-TR"
      )!
    );

    const original = character("al-127691", 39342);

    expect(getMarketReferencePrice(tr, {
      catalog: [original],
    })).toBe(30000);
  });

  it("refuse un prix sans personnage original", () => {
    const tr = customTranscendanceAsCard(
      CUSTOM_TRANSCENDANCE_CARDS.find(
        c => c.id === "trans-deku"
      )!
    );

    expect(getMarketReferencePrice(tr, {
      catalog: [],
    })).toBeNull();
  });
});
