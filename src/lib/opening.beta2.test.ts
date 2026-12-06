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
