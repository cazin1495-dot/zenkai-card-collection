import protectedRarities from "./catalog-rarities.json";
import { describe, expect, it } from "vitest";
import {
  boosterStock,
  bestRarity,
  cardIdentity,
  characterRarity,
  effectiveDropRate,
  GOKU_CARD_ID,
  CARDS_PER_BOOSTER,
  CUSTOM_RARITY,
  DROP_RATES,
  STOCK_CAP,
  PITY_LIMIT,
  TRANSCEND_CHANCE_LABEL,
  TRANSCEND_CHANCE_PERCENT,
  formatCountdown,
  getPackCardBack,
  getCardMarketPrice,
  getCardPopularityFactor,
  getCardRecycleValue,
  inPack,
  isTranscendanceCatalogCard,
  normalizeCatalogCard,
  applyCatalogRarityLock,
  PACKS,
  rarityFromRoll,
  type Card,
} from "./cards";

const t0 = new Date("2026-11-19T12:00:00Z");
const min = 60_000;

describe("local card economics", () => {
  it("prices each rarity and clamps and rounds popularity adjustments", () => {
    expect(["commune", "non_commune", "rare", "epique", "legendaire", "mythique", "transcendance"].map(
      (rarity) => getCardMarketPrice({ rarity: rarity as import("./cards").Rarity }),
    )).toEqual([10, 25, 60, 150, 400, 1200, 5000]);
    expect(getCardMarketPrice({ rarity: "rare", popularity: -100 })).toBe(60);
    expect(getCardMarketPrice({ rarity: "rare", popularity: 32000 })).toBe(100);
    expect(getCardMarketPrice({ rarity: "rare", popularity: 100000 })).toBe(145);
    expect(getCardPopularityFactor({ popularity: 31999 })).toBeCloseTo(1.63998, 5);
    expect(getCardPopularityFactor({ popularity: 32000 })).toBeGreaterThanOrEqual(1.4);
  });
  it("protects Transcendance and computes standard recycling from market value", () => {
    expect(getCardRecycleValue({ rarity: "transcendance", popularity: 80000 })).toBe(0);
    expect(getCardRecycleValue({ rarity: "rare", popularity: 32000 })).toBe(40);
    expect(getCardRecycleValue({ rarity: "commune" })).toBe(4);
  });
});

describe("booster stock", () => {
  it("gains +1 booster every 10 minutes", () => {
    expect(boosterStock(3, t0, t0.getTime()).count).toBe(3);
    expect(boosterStock(3, t0, t0.getTime() + 9 * min).count).toBe(3);
    expect(boosterStock(3, t0, t0.getTime() + 10 * min).count).toBe(4);
    expect(boosterStock(3, t0, t0.getTime() + 35 * min).count).toBe(6);
  });
  it("shows time left before the next booster", () => {
    const remaining = boosterStock(3, t0, t0.getTime() + 1 * min).nextInMs;
    expect(remaining).not.toBeNull();
    if (remaining === null) throw new Error("Expected countdown");
    expect(formatCountdown(remaining)).toBe("09:00");
  });
  it("never exceeds 15 boosters", () => {
    expect(STOCK_CAP).toBe(15);
    const s = boosterStock(14, t0, t0.getTime() + 300 * min);
    expect(s.count).toBe(15);
    expect(s.nextInMs).toBeNull();
  });
});

describe("card identity", () => {
  it("keeps Goku in the card catalogue", () => {
    expect(GOKU_CARD_ID).toBe("al-246");
  });
  it("evolves Goku into Ultra Instinct without renaming the base card", () => {
    const card = { id: "al-246", name: "Son Goku", title: "Guerrier Saiyan" } as Card;
    expect(cardIdentity(card, true).name).toBe("Son Goku (Ultra Instinct)");
    expect(cardIdentity(card, false).name).toBe("Son Goku");
  });
});

describe("booster content", () => {
  const rates = {
      secrete: 0,
      commune: 44.03,
      duo: 0,
      non_commune: 31.5,
      rare: 17.5,
      epique: 5,
      legendaire: 1.6,
      mythique: 0.35,
      transcendance: 0.02,
    } as const;
  it("uses the requested per-card rates and totals 100%", () => {
    expect(DROP_RATES).toEqual(rates);
    expect(Object.values(DROP_RATES).reduce((total, rate) => total + rate, 0)).toBeCloseTo(100, 10);
    for (const [rarity, rate] of Object.entries(rates)) {
      expect(effectiveDropRate(rarity as keyof typeof rates)).toBe(rate);
      expect(effectiveDropRate(rarity as keyof typeof rates, "shonen")).toBe(rate);
    }
    expect(effectiveDropRate("mythique", "zenkai")).toBe(0.7);
    expect(effectiveDropRate("transcendance", "zenkai")).toBe(0.1);
  });
  it.each([
    [0, "commune"],
[44.0299, "commune"],
[44.03, "non_commune"],
[75.5299, "non_commune"],
[75.53, "rare"],
[93.0299, "rare"],
[93.03, "epique"],
[98.0299, "epique"],
[98.03, "legendaire"],
[99.6299, "legendaire"],
[99.63, "mythique"],
[99.9799, "mythique"],
[99.98, "transcendance"],
  ] as const)("maps roll %s to %s", (roll, rarity) => {
    expect(rarityFromRoll(roll)).toBe(rarity);
  });
it.each([
  [0, "commune"],
  [29.9999, "commune"],
  [30, "non_commune"],
  [61.9999, "non_commune"],
  [62, "rare"],
  [85.9999, "rare"],
  [86, "epique"],
  [95.9999, "epique"],
  [96, "legendaire"],
  [99.1999, "legendaire"],
  [99.2, "mythique"],
  [99.8999, "mythique"],
  [99.9, "transcendance"],
] as const)("Zenkai booster roll %s maps to %s", (roll, rarity) => {
  expect(rarityFromRoll(roll, "zenkai")).toBe(rarity);
});
  it("keeps the Mythique pity limit at 250 boosters", () => expect(PITY_LIMIT).toBe(250));
  it("uses the dedicated 0.02% Transcendance drop rate", () => {
    expect(TRANSCEND_CHANCE_PERCENT).toBe(0.02);
    expect(TRANSCEND_CHANCE_LABEL).toBe("0.02 %");
  });
  it("filters Transcendance rarity and TR-suffixed codes from the standard catalog", () => {
    expect(isTranscendanceCatalogCard({ id: "al-123", rarity: "Transcendance" })).toBe(true);
    expect(isTranscendanceCatalogCard({ id: "al-123-TR", rarity: "mythique" })).toBe(true);
    expect(isTranscendanceCatalogCard({ id: "al-123", name: "Son Goku (Ultra Instinct)", rarity: "mythique" })).toBe(true);
    expect(isTranscendanceCatalogCard({ id: "al-123", rarity: "mythique" })).toBe(false);
    expect(isTranscendanceCatalogCard({ id: "goku-black-TR", name: "Goku Black", rarity: "Transcendance" })).toBe(true);
  });
  it("normalizes the existing Goku Black catalog card to Mythique in both requested packs", () => {
    const gokuBlack = normalizeCatalogCard({
      id: "goku-black",
      name: "Goku Black",
      title: "Dragon Ball Super",
      rarity: "rare",
      description: "",
      sort_order: 2,
      category: "seinen",
      role: null,
    });

    expect(gokuBlack.rarity).toBe("mythique");
    expect(inPack(gokuBlack, "antagoniste")).toBe(true);
    expect(inPack(gokuBlack, "shonen")).toBe(true);
  });
  it.each([
    ["Hancock", "Boa Hancock", "Hancock Boa", "Whitebeard", "Edward Newgate", "Newgate Edward", "Barbe Blanche", "Pain", "Nagato",
      "Shikamaru", "Shikamaru Nara", "Yamato", "Nami", "Hinata", "Hinata Hyuga", "Hinata Hyuuga", "Trunks",
      "Mirai Trunks", "Future Trunks", "Hashirama", "Hashirama Senju", "Mei Mei", "Tobirama",
      "Tobirama Senju", "Kawaki", "Kenjaku", "Minato", "Minato Namikaze"],
    ["Grimmjow", "Grimmjow Jaegerjaquez", "Zaraki", "Kenpachi Zaraki", "Orihime", "Orihime Inoue",
      "Hitsugaya", "Toshiro Hitsugaya", "Byakuya", "Byakuya Kuchiki", "Rock Lee", "Lee", "Tobi",
      "Choso", "Chousou", "Mahito", "Doflamingo", "Donquixote Doflamingo", "Doflamingo Donquixote", "Franky", "Jinbe",
      "Jinbei", "Renji", "Renji Abarai", "Beerus", "Neji", "Neji Hyuga", "Neji Hyuuga", "Kurama", "Kyubi", "Sabo",
      "Bardock", "Whis", "Sarada", "Sarada Uchiha", "Mitsuki", "Killer Bee", "Killer B"],
  ])("normalizes every requested name and case variant", (...names) => {
    const rarity = names[0] === "Hancock" ? "mythique" : "legendaire";
    for (const name of names) {
      const card: Card = { id: name, name: `  ${name.toUpperCase()}  `, title: "", description: "", rarity: "rare", sort_order: 0 };
      expect(normalizeCatalogCard(card).rarity, name).toBe(rarity);
      expect(card.rarity).toBe("rare");
    }
  });
  it("uses whole names and preserves unrelated and Transcendance cards", () => {
    const card: Card = { id: "x", name: "Ruan Mei", title: "", description: "", rarity: "rare", sort_order: 0 };
    for (const name of ["Ruan Mei", "Seele", "Leeann", "Sabo Jr", "constructor"]) {
      expect(normalizeCatalogCard({ ...card, name }).rarity).toBe("rare");
    }
    expect(normalizeCatalogCard({ ...card, name: "Tōshirō Hitsugaya" }).rarity).toBe("legendaire");
    expect(normalizeCatalogCard({ ...card, name: "Nami", id: "nami-TR" }).rarity).toBe("rare");
    expect(normalizeCatalogCard({ ...card, name: "Nami", transcendance_series_number: "001" }).rarity).toBe("rare");
  });
  it.each(["shonen", "Shonen Mix", "shonen-mix", "SHONEN-MIX", "shonen_mix", "all", "all-star"])(
    "includes the full catalogue in Shonen Mix aliases (%s)",
    (pack) => {
      const card: Card = {
        id: "seinen-card",
        name: "Seinen",
        title: "",
        description: "",
        rarity: "rare",
        sort_order: 0,
        category: "seinen",
      };
      expect(inPack(card, pack)).toBe(true);
    },
  );
  it("applies custom lowercase name overrides before existing rules without changing Transcendance", () => {
    const card: Card = { id: "nami", name: "NAMI", title: "", description: "", rarity: "rare", sort_order: 0 };
    CUSTOM_RARITY["nami"] = "legendaire";
    CUSTOM_RARITY["goku black"] = "legendaire";
    CUSTOM_RARITY["méi"] = "mythique";
    try {
      expect(normalizeCatalogCard(card)).toMatchObject({ rarity: "legendaire", serverRarity: "rare" });
      expect(normalizeCatalogCard({ ...card, id: "goku-black", name: "Goku Black" }))
        .toMatchObject({ rarity: "legendaire", category: "shonen", role: "antagoniste" });
      expect(normalizeCatalogCard({ ...card, name: "MÉI" }).rarity).toBe("mythique");
      expect(normalizeCatalogCard({ ...card, id: "nami-TR" }).rarity).toBe("rare");
      expect(normalizeCatalogCard({ ...card, name: "Namiko" }).rarity).toBe("rare");
    } finally {
      delete CUSTOM_RARITY["nami"];
      delete CUSTOM_RARITY["goku black"];
      delete CUSTOM_RARITY["méi"];
    }
  });
  it("ranks Non Commune between Commune and Rare", () => {
    expect(bestRarity(["commune", "non_commune"])).toBe("non_commune");
    expect(bestRarity(["non_commune", "rare"])).toBe("rare");
  });
  it("contains 5 cards", () => expect(CARDS_PER_BOOSTER).toBe(5));
  it("ranks transcendance above mythique", () => {
    expect(bestRarity(["rare", "mythique", "transcendance"])).toBe("transcendance");
    expect(bestRarity(["rare", "legendaire", "mythique"])).toBe("mythique");
  });
});

describe("packs", () => {
  const villain = { id: "test-villain", category: "shonen", role: "antagoniste" } as Card;
  it("uses themed card backs for Seinen, Shojo, Sport, Antagoniste and Protagoniste", () => {
    expect(getPackCardBack("seinen")).toBe("/card-back-seinen.png");
    expect(getPackCardBack("shojo")).toBe("/card-back-shojo.png");
    expect(getPackCardBack("sport")).toBe("/carte%20sport.jpg");
    expect(getPackCardBack("antagoniste")).toBe("/card-back-antagoniste.png");
    expect(getPackCardBack("protagoniste")).toBe("/card-back-protagoniste.png");
    for (const pack of ["shonen", "zenkai"] as const) {
      expect(getPackCardBack(pack)).toBe("/image_39f4fe98.jpg");
    }
  });
  it("keeps the six original packs alongside Zenkai and Duo", () => {
    expect(PACKS.map((pack) => pack.id)).toEqual([
      "shonen",
      "seinen",
      "shojo",
      "sport",
      "antagoniste",
      "protagoniste",
      "zenkai",
      "duo",
    ]);
  });
  it("includes all categories and roles in both universal packs", () => {
    for (const pack of ["shonen", "zenkai"] as const) {
      for (const category of ["shonen", "seinen", "shojo", "sport", null] as const) {
        for (const role of ["antagoniste", "protagoniste", null] as const) {
          expect(inPack({ id: "test-universal", category, role } as Card, pack)).toBe(true);
        }
      }
    }
  });
  it("puts villains in the Antagoniste and their genre packs only", () => {
    expect(inPack(villain, "antagoniste")).toBe(true);
    expect(inPack(villain, "shonen")).toBe(true);
    expect(inPack(villain, "protagoniste")).toBe(false);
    expect(inPack(villain, "seinen")).toBe(false);
  });
});

describe("Uncommon rarity restoration", () => {
  const card: Card = {
    id: "pc50-nojiko",
    name: "Nojiko",
    title: "One Piece",
    rarity: "non_commune",
    description: "",
    sort_order: 20813,
    popularity: 8600,
    category: "shonen",
  };

  it("preserves original uncommon rarity", () => {
    expect(normalizeCatalogCard(card, {}).rarity)
      .toBe("non_commune");
  });

  it("preserves uncommon cards regardless of popularity", () => {
    for (const popularity of [0, 100, 800, 8600, 50000]) {
      expect(
        normalizeCatalogCard({ ...card, popularity }, {}).rarity
      ).toBe("non_commune");
    }
  });

  it("restores uncommon rarity from serverRarity", () => {
    expect(
      normalizeCatalogCard({
        ...card,
        rarity: "legendaire",
        serverRarity: "non_commune",
      }, {}).rarity
    ).toBe("non_commune");
  });

  it("protects registered uncommon rarity from overrides", () => {
    expect(
      normalizeCatalogCard(card, {
        [card.id]: "mythique",
      }).rarity
    ).toBe("non_commune");
  });

  it("does not mutate the original card", () => {
    normalizeCatalogCard(card, {
      [card.id]: "mythique",
    });
    expect(card.rarity).toBe("non_commune");
  });
});


describe("Historical rarity protection", () => {
  it("prioritizes manual name overrides", () => {
    expect(
      characterRarity("Muichiro Tokito", "mythique", "test-muichiro", {
        "name:muichiro tokito": "rare",
      })
    ).toBe("rare");
  });

  it("preserves historical legendary rarity", () => {
    expect(
      characterRarity("Muichiro Tokito", "commune", "test-muichiro", {})
    ).toBe("legendaire");
  });

  it("prioritizes card ID over name overrides", () => {
    expect(
      characterRarity("Muichiro Tokito", "commune", "test-muichiro", {
        "test-muichiro": "epique",
        "name:muichiro tokito": "rare",
      })
    ).toBe("epique");
  });

  it("protects Transcendance from manual overrides", () => {
    expect(
      characterRarity("Goku", "transcendance", "test-goku", {
        "test-goku": "commune",
      })
    ).toBe("transcendance");
  });
});

describe("Duo pack catalogue", () => {
  it("includes every standard rarity across all genres", () => {
    for (const rarity of ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as const) {
      for (const category of ["shonen", "seinen", "shojo", "sport", null] as const) {
        expect(inPack({
          id: "duo-test-standard",
          name: "Personnage test",
          title: "Anime test",
          description: "",
          sort_order: 1,
          rarity,
          category,
        }, "duo")).toBe(true);
      }
    }
  });

  it("excludes Transcendance even with an explicit Duo assignment", () => {
    expect(inPack({
      id: "test-duo-transcendance",
      rarity: "transcendance",
      pack_ids: ["duo"],
    } as unknown as Card, "duo")).toBe(false);

    expect(inPack({
      id: "test-duo-mythique-tr",
      rarity: "mythique",
      transcendance_series_number: "ZEN-TEST-TR",
    } as Card, "duo")).toBe(false);
  });

  it("uses the exclusive Duo card back", () => {
    expect(getPackCardBack("duo")).toBe("/carte%20duo.webp");
  });
});

describe("Duo drop rates", () => {
  it("uses Zenkai rates for every standard rarity", () => {
    for (const rarity of [
      "commune", "non_commune", "rare",
      "epique", "legendaire", "mythique",
    ] as const) {
      expect(effectiveDropRate(rarity, "duo"))
        .toBe(effectiveDropRate(rarity, "zenkai"));
    }
  });

  it("replaces Transcendance with Duo", () => {
    expect(effectiveDropRate("transcendance", "duo")).toBe(0);
    expect(effectiveDropRate("duo", "duo")).toBe(0.1);
  });

  it("keeps Duo exclusive to its own pack", () => {
    for (const pack of PACKS) {
      if (pack.id !== "duo") {
        expect(effectiveDropRate("duo", pack.id)).toBe(0);
      }
    }
  });

  it("has a total drop rate of 100 percent", () => {
    const total = ([
      "commune", "non_commune", "rare", "epique",
      "legendaire", "mythique", "transcendance", "duo",
    ] as const).reduce(
      (sum, rarity) => sum + effectiveDropRate(rarity, "duo"), 0
    );
    expect(total).toBeCloseTo(100);
  });
});


describe("Permanent catalogue rarity lock", () => {
  const card = {
    id: "al-246",
    name: "Son Goku",
    title: "Dragon Ball",
    description: "",
    sort_order: 1,
    rarity: "commune",
  } as Card;

  const expected = protectedRarities["al-246"];

  it("restores the registered rarity", () => {
    expect(normalizeCatalogCard(card, {}).rarity)
      .toBe(expected);
  });

  it("rejects accidental Duo rarity on a classic card", () => {
    const incoming = { ...card, rarity: "duo" } as Card;

    expect(applyCatalogRarityLock(incoming, {}).rarity)
      .toBe(expected);

    expect(normalizeCatalogCard(incoming, {}).rarity)
      .toBe(expected);

    expect(incoming.rarity).toBe("duo");
  });

  it("rejects accidental Transcendance rarity on a classic card", () => {
    const incoming = {
      ...card,
      rarity: "transcendance",
    } as unknown as Card;

    expect(applyCatalogRarityLock(incoming, {}).rarity)
      .toBe(expected);

    expect(normalizeCatalogCard(incoming, {}).rarity)
      .toBe(expected);
  });

  it("preserves registered Duo cards", () => {
    const duo = {
      ...card,
      id: "duo-goku-vegeta",
      name: "Goku et Vegeta",
      rarity: "mythique",
    } as Card;

    expect(normalizeCatalogCard(duo, {}).rarity)
      .toBe("duo");

    expect(normalizeCatalogCard(duo, {
      [duo.id]: "commune",
    }).rarity).toBe("duo");
  });

  it("preserves historical Transcendance identities", () => {
    const special = {
      ...card,
      id: "c5-emma-tr",
      name: "Emma",
      rarity: "commune",
    } as Card;

    expect(normalizeCatalogCard(special, {
      [special.id]: "mythique",
    })).toEqual({ ...special, serverRarity: "commune" });
  });

  it("protects historical rarity against legacy administrator overrides", () => {
    expect(normalizeCatalogCard(card, {
      [card.id]: "rare",
      "name:son goku": "epique",
    }).rarity).toBe("mythique");

    expect(normalizeCatalogCard(card, {
      "name:son goku": "legendaire",
    }).rarity).toBe("mythique");

    expect(normalizeCatalogCard(card, {}).rarity)
      .toBe(expected);
  });

  it("allows new unregistered characters", () => {
    const fresh = {
      ...card,
      id: "test-future-catalogue-character",
      name: "Personnage futur",
      rarity: "epique",
    } as Card;

    expect(normalizeCatalogCard(fresh, {}).rarity)
      .toBe("epique");
  });
});
