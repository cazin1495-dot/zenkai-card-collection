import { describe, expect, it, vi } from "vitest";
import { isRewardSeal, parseBeta2Opening } from "./opening.beta2";
import type { Card, BaseRarity } from "./cards";

vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: vi.fn() }));
vi.mock("./economy.beta2", () => ({ openBeta2Boosters: vi.fn() }));

const rarities: Card['rarity'][] = ["commune", "non_commune", "rare", "epique", "duo"];
const cards: Card[] = rarities.map((rarity, index) => ({
  id: `test-duo-seal-${index}`, name: `Carte ${index}`, title: "Test",
  description: "", rarity, sort_order: index,
}));
const request = { requestId: "duo-seal-request", pack: "shonen", count: 1, reward: "sceau_duo" };
function receipt() {
  return {
    request_id: request.requestId, consumed_reward: request.reward,
    opened: 1, zen_cost: 0, stock_used: 0, bonus_used: 0, booster_xp: 0,
    discovery_xp: 2900,
    discoveries: Object.fromEntries(rarities.map(rarity => [rarity, 1])),
    cards: cards.map((card, index) => ({
      user_card_id: `copy-${index}`, card_id: card.id, custom_transcendance: false,
      new_discovery: true, new_to_collection: true,
    })),
  };
}

describe("Sceau Duo officiel", () => {
  it("reconnait les trois sceaux sans accepter un booster classique", () => {
    for (const reward of ["sceau_duo", "sceau_mythique", "sceau_transcendance"]) {
      expect(isRewardSeal(reward)).toBe(true);
    }
    expect(isRewardSeal("duo")).toBe(false);
  });
  it("valide cinq cartes dans l'ordre et 2900 XP", () => {
    const result = parseBeta2Opening(receipt(), request, cards);
    expect(result.pulled.map(item => item.card.rarity)).toEqual(rarities);
    expect(result.sealSummary).toEqual({ reward: "sceau_duo", cardCount: 5,
      discoveryXp: 2900, discoveries: receipt().discoveries });
  });
  it("valide zero XP sans nouvelle decouverte", () => {
    const value = { ...receipt(), discovery_xp: 0, discoveries: {},
      cards: receipt().cards.map(card => ({ ...card, new_discovery: false, new_to_collection: false })) };
    expect(parseBeta2Opening(value, request, cards).sealSummary?.discoveryXp).toBe(0);
  });
  it("refuse une derniere carte non Duo", () => {
    const value = receipt();
    value.cards[4]!.card_id = cards[3]!.id;
    expect(() => parseBeta2Opening(value, request, cards)).toThrow("Composition du sceau incoherente");
  });
  it("refuse une fausse Transcendance en derniere carte", () => {
    const value = receipt();
    value.cards[4]!.custom_transcendance = true;
    expect(() => parseBeta2Opening(value, request, cards)).toThrow("Composition du sceau incoherente");
  });
  it("refuse le mauvais XP, un cout ou une ouverture multiple", () => {
    expect(() => parseBeta2Opening({ ...receipt(), discovery_xp: 650 }, request, cards)).toThrow();
    expect(() => parseBeta2Opening({ ...receipt(), zen_cost: 1 }, request, cards)).toThrow();
    expect(() => parseBeta2Opening(receipt(), { ...request, count: 5 }, cards)).toThrow();
  });
});
