import { describe, expect, it } from "vitest";
import { parseBeta2Opening } from "./opening.beta2";
import type { Card } from "./cards";

const card: Card = {
  id: "test-card",
  name: "Test",
  title: "Test",
  description: "",
  rarity: "rare",
  sort_order: 1,
};

const request = {
  requestId: "test-opening",
  pack: "shonen",
  count: 1,
  reward: null,
};

function receipt() {
  return {
    request_id: request.requestId,
    pack: request.pack,
    opened: 1,
    cards: Array.from({ length: 5 }, (_, i) => ({
      user_card_id: `copy-${i}`,
      card_id: card.id,
      custom_transcendance: false,
      new_to_collection: i === 0,
    })),
  };
}

describe("Ouvertures serveur Beta2", () => {
  it("affiche exactement les cinq cartes du serveur", () => {
    const result = parseBeta2Opening(
      receipt(), request, [card]
    );

    expect(result.pulled).toHaveLength(5);
    expect(result.pulled[0]?.card.id).toBe(card.id);
    expect(result.pulled[0]?.isNew).toBe(true);
    expect(result.pulled[1]?.isNew).toBe(false);
  });

  it("rejette une autre transaction", () => {
    expect(() => parseBeta2Opening({
      ...receipt(),
      request_id: "autre-ouverture",
    }, request, [card])).toThrow();
  });

  it("rejette un mauvais nombre de cartes", () => {
    expect(() => parseBeta2Opening({
      ...receipt(),
      cards: [],
    }, request, [card])).toThrow();
  });

  it("rejette une copie dupliquee", () => {
    const value = receipt();
    value.cards = value.cards.map(row => ({
      ...row,
      user_card_id: "meme-copie",
    }));

    expect(() => parseBeta2Opening(
      value, request, [card]
    )).toThrow();
  });

  it("refuse une carte inconnue du catalogue", () => {
    expect(() => parseBeta2Opening(
      receipt(), request, []
    )).toThrow();
  });
});

describe("Ouvertures multiples des recompenses", () => {
  it.each([5, 10])(
    "accepte exactement les cartes du lot x%s",
    count => {
      const batchRequest = {
        ...request,
        reward: "rare",
        count,
      };

      const batchReceipt = {
        ...receipt(),
        opened: count,
        consumed_reward: "rare",
        zen_cost: 0,
        stock_used: 0,
        bonus_used: 0,
        cards: Array.from(
          { length: count * 5 },
          (_, i) => ({
            user_card_id: `batch-copy-${i}`,
            card_id: card.id,
            custom_transcendance: false,
            new_to_collection: i === 0,
          })
        ),
      };

      const result = parseBeta2Opening(
        batchReceipt,
        batchRequest,
        [card]
      );

      expect(result.pulled).toHaveLength(count * 5);

      expect(new Set(
        result.pulled.map(row => row.userCardId)
      ).size).toBe(count * 5);

      expect(() => parseBeta2Opening(
        {
          ...batchReceipt,
          cards: batchReceipt.cards.slice(1),
        },
        batchRequest,
        [card]
      )).toThrow();

      expect(() => parseBeta2Opening(
        {
          ...batchReceipt,
          opened: 1,
        },
        batchRequest,
        [card]
      )).toThrow();
    }
  );
});

describe("Sceaux exclusifs Beta2", () => {
  const catalogue: Card[] = [
    { ...card, id: "seal-common", rarity: "commune" },
    { ...card, id: "seal-uncommon", rarity: "non_commune" },
    { ...card, id: "seal-rare", rarity: "rare" },
    { ...card, id: "seal-epic", rarity: "epique" },
    { ...card, id: "seal-mythic", rarity: "mythique" },
    {
      ...card,
      id: "seal-transcendance",
      rarity: "mythique",
      transcendance_series_number: "TEST-001-TR",
    },
  ];

  function sealRequest(
    reward = "sceau_mythique",
    count = 1,
  ) {
    return { ...request, reward, count };
  }

  function sealReceipt(
    reward = "sceau_mythique",
  ) {
    const selected = [
      ...catalogue.slice(0, 4),
      catalogue[
        reward === "sceau_transcendance" ? 5 : 4
      ]!,
    ];

    return {
      request_id: request.requestId,
      consumed_reward: reward,
      opened: 1,
      zen_cost: 0,
      stock_used: 0,
      bonus_used: 0,
      booster_xp: 0,
      discovery_xp:
        reward === "sceau_transcendance" ? 2900 : 1200,
      discoveries: {
        commune: 1,
        non_commune: 1,
        rare: 1,
        epique: 1,
        ...(reward === "sceau_transcendance"
          ? { transcendance: 1 }
          : { mythique: 1 }),
      },
      cards: selected.map((c, i) => ({
        user_card_id: `seal-copy-${i}`,
        card_id: c.id,
        custom_transcendance:
          reward === "sceau_transcendance" && i === 4,
        new_to_collection: true,
        new_discovery: true,
      })),
    };
  }

  it.each([
    "sceau_mythique",
    "sceau_transcendance",
  ])("accepte les cinq cartes garanties : %s", reward => {
    const result = parseBeta2Opening(
      sealReceipt(reward),
      sealRequest(reward),
      catalogue,
    );

    expect(result.pulled).toHaveLength(5);

    expect(
      result.pulled.slice(0, 4).map(c => c.card.rarity)
    ).toEqual([
      "commune",
      "non_commune",
      "rare",
      "epique",
    ]);

    expect(
      result.pulled[4]?.customTranscendance
    ).toBe(reward === "sceau_transcendance");

    expect(result.pulled[4]?.card.id).toBe(
      reward === "sceau_transcendance"
        ? "seal-transcendance"
        : "seal-mythic"
    );
  });

  it("preserve une ancienne ouverture Mythique", () => {
    const { opened, ...legacy } = sealReceipt();

    const result = parseBeta2Opening(
      {
        ...legacy,
        discovery_xp: 800,
        discoveries: { mythique: 1 },
        cards: legacy.cards.slice(-1),
      },
      sealRequest(),
      catalogue,
    );

    expect(result.pulled).toHaveLength(1);
    expect(result.pulled[0]?.card.id).toBe("seal-mythic");
  });

  it.each([
    ["sceau_mythique", 1200],
    ["sceau_transcendance", 2900],
  ] as const)("preserve les XP officiels : %s", (reward, xp) => {
    const result = parseBeta2Opening(
      sealReceipt(reward),
      sealRequest(reward),
      catalogue
    );

    expect(result.sealSummary?.discoveryXp).toBe(xp);
    expect(result.sealSummary?.cardCount).toBe(5);
    expect(result.sealSummary?.reward).toBe(reward);
  });

  it("ne recompte pas une carte deja decouverte", () => {
    const value = sealReceipt();

    value.cards[0]!.new_discovery = false;

    const { commune, ...discoveries } = value.discoveries;

    const result = parseBeta2Opening(
      {
        ...value,
        discovery_xp: 1160,
        discoveries,
      },
      sealRequest(),
      catalogue
    );

    expect(result.sealSummary?.discoveryXp).toBe(1160);
    expect(result.sealSummary?.discoveries.commune)
      .toBeUndefined();
  });

  it("accepte un sceau sans nouvelle decouverte", () => {
    const value = sealReceipt();

    value.cards.forEach(row => {
      row.new_discovery = false;
    });

    const result = parseBeta2Opening(
      {
        ...value,
        discovery_xp: 0,
        discoveries: {},
      },
      sealRequest(),
      catalogue
    );

    expect(result.sealSummary?.discoveryXp).toBe(0);
  });

  it("refuse un bilan XP incoherent", () => {
    expect(() => parseBeta2Opening(
      {
        ...sealReceipt(),
        discovery_xp: 9999,
      },
      sealRequest(),
      catalogue
    )).toThrow();
  });

  it("refuse un faux nombre de decouvertes", () => {
    const value = sealReceipt();

    expect(() => parseBeta2Opening(
      {
        ...value,
        discoveries: {
          ...value.discoveries,
          commune: 2,
        },
      },
      sealRequest(),
      catalogue
    )).toThrow();
  });

  it("refuse un nouveau Sceau Mythique incomplet", () => {
    const value = sealReceipt();

    expect(() => parseBeta2Opening(
      {
        ...value,
        cards: value.cards.slice(-1),
      },
      sealRequest(),
      catalogue,
    )).toThrow();
  });

  it("refuse un Sceau Transcendance incomplet", () => {
    const value = sealReceipt("sceau_transcendance");

    expect(() => parseBeta2Opening(
      {
        ...value,
        cards: value.cards.slice(-1),
      },
      sealRequest("sceau_transcendance"),
      catalogue,
    )).toThrow();
  });

  it("refuse une mauvaise rarete", () => {
    const value = sealReceipt();

    value.cards[0]!.card_id = "seal-rare";

    expect(() => parseBeta2Opening(
      value, sealRequest(), catalogue
    )).toThrow();
  });

  it("refuse une composition dans le mauvais ordre", () => {
    const value = sealReceipt();

    value.cards.reverse();

    expect(() => parseBeta2Opening(
      value, sealRequest(), catalogue
    )).toThrow();
  });

  it("refuse une fausse Transcendance", () => {
    const value = sealReceipt("sceau_transcendance");

    value.cards[4]!.card_id = "seal-mythic";

    expect(() => parseBeta2Opening(
      value,
      sealRequest("sceau_transcendance"),
      catalogue,
    )).toThrow();
  });

  it("refuse une Transcendance sans indicateur officiel", () => {
    const value = sealReceipt("sceau_transcendance");

    value.cards[4]!.custom_transcendance = false;

    expect(() => parseBeta2Opening(
      value,
      sealRequest("sceau_transcendance"),
      catalogue,
    )).toThrow();
  });

  it("refuse une Transcendance dans le Sceau Mythique", () => {
    const value = sealReceipt();

    value.cards[4]!.card_id = "seal-transcendance";
    value.cards[4]!.custom_transcendance = true;

    expect(() => parseBeta2Opening(
      value, sealRequest(), catalogue
    )).toThrow();
  });

  it.each([
    "zen_cost",
    "stock_used",
    "bonus_used",
    "booster_xp",
  ] as const)("refuse une valeur incorrecte : %s", field => {
    expect(() => parseBeta2Opening(
      {
        ...sealReceipt(),
        [field]: 1,
      },
      sealRequest(),
      catalogue,
    )).toThrow();
  });

  it.each([5, 10])(
    "refuse les activations multiples x%s",
    count => {
      expect(() => parseBeta2Opening(
        sealReceipt(),
        sealRequest("sceau_mythique", count),
        catalogue,
      )).toThrow();

      expect(() => parseBeta2Opening(
        sealReceipt("sceau_transcendance"),
        sealRequest("sceau_transcendance", count),
        catalogue,
      )).toThrow();
    }
  );

  it("refuse un autre type de sceau", () => {
    expect(() => parseBeta2Opening(
      sealReceipt(),
      sealRequest("sceau_transcendance"),
      catalogue,
    )).toThrow();
  });

  it("refuse une copie dupliquee", () => {
    const value = sealReceipt();

    value.cards[1]!.user_card_id =
      value.cards[0]!.user_card_id;

    expect(() => parseBeta2Opening(
      value, sealRequest(), catalogue
    )).toThrow();
  });

  it("refuse une carte absente du catalogue", () => {
    expect(() => parseBeta2Opening(
      sealReceipt(),
      sealRequest(),
      catalogue.slice(0, 4),
    )).toThrow();
  });
});
