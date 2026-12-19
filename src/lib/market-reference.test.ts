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
  DUO_MANUAL_REFERENCE_PRICES,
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
  it("exige deux membres ou une cote manuelle explicite pour chaque Duo", () => {
    for (const card of DUO_CARDS) {
      const members = DUO_MARKET_MEMBERS[card.id];
      const manual = DUO_MANUAL_REFERENCE_PRICES[card.id];

      if (typeof manual === "number") {
        expect(members).toBeUndefined();
        expect(getMarketReferencePrice(card)).toBe(manual);
      } else {
        expect(members).toBeDefined();
        expect(members).toHaveLength(2);
        expect(members?.[0]).not.toBe(members?.[1]);
      }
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


describe("ZENKAI - Exceptions ciblees des nouvelles Duo", () => {
  const manualPrices = [
    ["duo-zero-two-hiro", 20000],
    ["duo-joel-ellie", 22000],
    ["duo-leon-ada", 20000],
    ["duo-roxas-axel", 18000],
    ["duo-sora-riku", 22000],
  ] as const;

  it("limite les prix manuels aux cinq identifiants valides", () => {
    expect(DUO_MANUAL_REFERENCE_PRICES).toEqual(Object.fromEntries(manualPrices));
  });

  it.each(manualPrices)("conserve la cote manuelle %s", (id, price) => {
    const card = character(id, 0, "duo");
    expect(getMarketReferencePrice(card)).toBe(price);
    expect(getMarketReferencePrice(card, { catalog: [] })).toBe(price);
    expect(DUO_MARKET_MEMBERS[id]).toBeUndefined();
  });

  it.each([
    ["duo-mitsuri-obanai", 0, "mythique", 0, "legendaire", 22000],
    ["duo-tanjiro-giyu", 70000, "mythique", 0, "mythique", 24000],
    ["duo-zenitsu-nezuko", 0, "mythique", 65000, "mythique", 23285],
  ] as const)("utilise le secours cible pour %s", (id, popA, rarityA, popB, rarityB, price) => {
    const card = character(id, 0, "duo");
    const a = character("test-secours-a", popA, rarityA);
    const b = character("test-secours-b", popB, rarityB);
    expect(getMarketReferencePrice(card, { duoMembers: [a, b] })).toBe(price);
    expect(getMarketReferencePrice(card, { duoMembers: [b, a] })).toBe(price);
    expect(getMarketReferencePrice(card, { catalog: [] })).toBeNull();
  });

  it("ne remplace jamais un score connu ni une popularite historique inconnue", () => {
    const a = character("test-score-a", 10000, "mythique");
    const b = character("test-score-b", 20000, "mythique");
    const standard = character("duo-test", 0, "duo");
    const targeted = character("duo-mitsuri-obanai", 0, "duo");
    expect(getMarketReferencePrice(targeted, { duoMembers: [a, b] }))
      .toBe(getMarketReferencePrice(standard, { duoMembers: [a, b] }));
    expect(getMarketReferencePrice(standard, {
      duoMembers: [a, character("test-score-inconnu", 0, "mythique")],
    })).toBeNull();
    expect(getMarketReferencePrice(targeted, { duoMembers: [a, a] })).toBeNull();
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

describe("ZENKAI - Cotations des Duo 067 a 069", () => {
  it.each([
    ["duo-dialga-palkia", "pk-483", 0, "legendaire", "pk-484", 0, "legendaire", 20000],
    ["duo-karma-nagisa", "ac-karma", 21500, "mythique", "ac-nagisa", 20000, "mythique", 9930],
    ["duo-gazelle-torch", "pc3-gazelle", 8800, "non_commune", "pc3-burn", 8800, "non_commune", 6515],
  ] as const)("calcule la cote officielle de %s", (id, idA, popA, rarityA, idB, popB, rarityB, price) => {
    const duo = DUO_CARDS.find(card => card.id === id)!;
    const a = character(idA, popA, rarityA);
    const b = character(idB, popB, rarityB);
    expect(duo).toBeDefined();
    expect(resolveDuoMembers(id, [a, b])).toEqual([a, b]);
    expect(getMarketReferencePrice(duo, { catalog: [a, b] })).toBe(price);
    expect(getMarketReferencePrice(duo, { catalog: [b, a] })).toBe(price);
    expect(getMarketReferencePrice(duo, { catalog: [a] })).toBeNull();
  });
});

describe("ZENKAI - Correction des references marche 142", () => {
  it.each([
    "gogeta-film-z-transcendance",
    "vegetto-blue-transcendance",
  ])("attribue la reference validee a %s", (id) => {
    const source = CUSTOM_TRANSCENDANCE_CARDS.find(card => card.id === id);
    expect(source).toBeDefined();
    const card = customTranscendanceAsCard(source!);
    expect(getMarketReferencePrice(card)).toBe(25000);
    expect(getMarketReferencePrice(card, { catalog: [], transcended: true })).toBe(25000);
  });

  it("ne cree pas de reference pour une exclusive inconnue", () => {
    const source = CUSTOM_TRANSCENDANCE_CARDS.find(card => card.id === "gogeta-film-z-transcendance")!;
    const card = customTranscendanceAsCard({ ...source, id: "exclusive-inconnue", name: "Personnage inconnu" });
    expect(getMarketReferencePrice({ ...card, popularity: 0 })).toBeNull();
  });

  it.each([
    "duo-aurore-tiplouf",
    "duo-cornelia-lucario",
    "duo-cynthia-carchacrok",
    "duo-gladio-silvallie",
    "duo-groudon-kyogre",
    "duo-ho-oh-lugia",
    "duo-koraidon-miraidon",
    "duo-lilie-goupix-alola",
    "duo-mew-mewtwo",
    "duo-ondine-togepi",
    "duo-reshiram-zekrom",
    "duo-sacha-pikachu",
    "duo-solgaleo-lunala",
    "duo-xerneas-yveltal",
    "duo-zacian-zamazenta",
  ])("synchronise le secours serveur pour %s", (id) => {
    const card = DUO_CARDS.find(item => item.id === id)!;
    expect(card).toBeDefined();
    const a = character("test-pokemon-a", 0, "mythique");
    const b = character("test-pokemon-b", 0, "legendaire");
    expect(getMarketReferencePrice(card, { duoMembers: [a, b] })).toBe(22000);
    expect(getMarketReferencePrice(card, { duoMembers: [b, a] })).toBe(22000);
    expect(getMarketReferencePrice(card, { catalog: [] })).toBeNull();
  });

  it("preserve les popularites connues des Duo Pokemon", () => {
    const a = character("test-pokemon-a", 10000, "mythique");
    const b = character("test-pokemon-b", 20000, "legendaire");
    const standard = character("duo-test", 0, "duo");
    const expected = getMarketReferencePrice(standard, { duoMembers: [a, b] });
    expect(expected).not.toBeNull();
    for (const id of [
      "duo-aurore-tiplouf",
      "duo-cornelia-lucario",
      "duo-cynthia-carchacrok",
      "duo-gladio-silvallie",
      "duo-groudon-kyogre",
      "duo-ho-oh-lugia",
      "duo-koraidon-miraidon",
      "duo-lilie-goupix-alola",
      "duo-mew-mewtwo",
      "duo-ondine-togepi",
      "duo-reshiram-zekrom",
      "duo-sacha-pikachu",
      "duo-solgaleo-lunala",
      "duo-xerneas-yveltal",
      "duo-zacian-zamazenta",
    ]) {
      const card = DUO_CARDS.find(item => item.id === id)!;
      expect(getMarketReferencePrice(card, { duoMembers: [a, b] })).toBe(expected);
    }
  });
});
