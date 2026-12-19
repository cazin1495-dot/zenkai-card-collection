import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "./cards";
import { openingFailureMessage } from "./booster-opening-availability";
import {
  acknowledgeBeta2Opening,
  executeBeta2Opening,
  readPendingBeta2Opening,
} from "./opening.beta2";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  rpc: vi.fn(),
  openBoosters: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({ auth: { getSession: mocks.getSession }, rpc: mocks.rpc }),
}));
vi.mock("./economy.beta2", () => ({ openBeta2Boosters: mocks.openBoosters }));

const userId = "retry-test-player";
const key = `zenkai:beta2:pending-opening:${userId}`;
const requestId = "12345678-1234-4234-8234-123456789abc";
const codes = ["57014", "55P03", "40P01"] as const;
const rewards = [null, "sceau_mythique", "sceau_transcendance", "sceau_duo"] as const;
type Reward = (typeof rewards)[number];

const rarities: Card["rarity"][] = ["commune", "non_commune", "rare", "epique", "mythique", "duo"];
const cards: Card[] = rarities.map((rarity, index) => ({
  id: `retry-test-card-${index}`, name: `Carte ${index}`, title: "Test",
  description: "", rarity, sort_order: index,
}));
cards.push({ ...cards[4]!, id: "retry-test-transcendance", transcendance_series_number: "TEST-001-TR" });

function receipt(reward: Reward) {
  const last = reward === "sceau_duo" ? 5 : reward === "sceau_transcendance" ? 6 : 4;
  return {
    request_id: requestId,
    pack: "shonen",
    opened: 1,
    consumed_reward: reward,
    zen_cost: 0,
    stock_used: 0,
    bonus_used: 0,
    booster_xp: 0,
    discovery_xp: 0,
    discoveries: {},
    cards: [...cards.slice(0, 4), cards[last]!].map((card, index) => ({
      user_card_id: `retry-copy-${index}`,
      card_id: card.id,
      custom_transcendance: reward === "sceau_transcendance" && index === 4,
      new_discovery: false,
      new_to_collection: false,
    })),
  };
}

const cases = rewards.flatMap(reward => codes.map(code => ({ reward, code })));

describe("Reprise des ouvertures Beta2 apres erreur temporaire", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem(key);
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: userId } } }, error: null });
  });

  afterEach(() => localStorage.removeItem(key));

  it.each([1, 5, 10])("creates a fresh request after an acknowledged opening x%s", async (count) => {
    mocks.openBoosters.mockImplementation(async (args) => ({
      ...receipt(null),
      request_id: args._request_id,
      opened: count,
      cards: Array.from({ length: count * 5 }, (_, i) => ({
        ...receipt(null).cards[i % 5]!,
        user_card_id: `${args._request_id}-${i}`,
      })),
    }));
    const first = await executeBeta2Opening(userId, "shonen", count, null, cards);
    acknowledgeBeta2Opening(userId, first.requestId);
    expect(readPendingBeta2Opening(userId)).toBeNull();
    const second = await executeBeta2Opening(userId, "shonen", count, null, cards);
    expect(second.requestId).not.toBe(first.requestId);
    expect(second.pulled).toHaveLength(count * 5);
    expect(mocks.openBoosters).toHaveBeenCalledTimes(2);
    expect(mocks.openBoosters).toHaveBeenLastCalledWith({ _pack: "shonen", _count: count, _request_id: second.requestId, _use_bonus: false });
    acknowledgeBeta2Opening(userId, second.requestId);
    expect(readPendingBeta2Opening(userId)).toBeNull();
  });

  it.each(cases)("conserve la demande $reward apres $code", async ({ reward, code }) => {
    const pending = { requestId, pack: "shonen", count: 1, reward, useBonus: false };
    // La demande a ete enregistree avant le premier appel au serveur.
    localStorage.setItem(key, JSON.stringify(pending));
    const failure = { code, message: "temporary database error" };
    const officialReceipt = receipt(reward);
    const transport = reward ? mocks.rpc : mocks.openBoosters;

    // Une reponse perdue laisse incertain le resultat du premier appel.
    transport.mockRejectedValueOnce(new Error("network response lost"));
    if (reward) {
      transport.mockResolvedValueOnce({ data: null, error: failure });
      transport.mockResolvedValueOnce({ data: officialReceipt, error: null });
    } else {
      transport.mockRejectedValueOnce(failure);
      transport.mockResolvedValueOnce(officialReceipt);
    }

    const open = () => executeBeta2Opening(userId, "shonen", 1, reward, cards);
    await expect(open()).rejects.toThrow("network response lost");
    expect(readPendingBeta2Opening(userId)).toEqual(pending);

    await expect(open()).rejects.toEqual(failure);
    expect(readPendingBeta2Opening(userId)).toEqual(pending);
    expect(openingFailureMessage(failure)).toContain("Serveur occupé");
    expect(openingFailureMessage(failure)).toContain("tirage en attente");
    expect(openingFailureMessage(failure)).toContain("double débit");

    const result = await open();
    expect(result.requestId).toBe(requestId);
    expect(result.pulled.map(item => item.userCardId)).toEqual(officialReceipt.cards.map(item => item.user_card_id));
    expect(readPendingBeta2Opening(userId)).toEqual(pending);
    expect(transport).toHaveBeenCalledTimes(3);

    // Les trois tentatives doivent utiliser exactement la meme demande.
    for (let n = 1; n <= 3; n++) {
      if (reward) {
        expect(mocks.rpc).toHaveBeenNthCalledWith(n, "redeem_reward_seal", { _seal: reward, _request_id: requestId });
      } else {
        expect(mocks.openBoosters).toHaveBeenNthCalledWith(n, {
          _pack: "shonen", _count: 1, _request_id: requestId, _use_bonus: false,
        });
      }
    }
    expect(reward ? mocks.openBoosters : mocks.rpc).not.toHaveBeenCalled();

    acknowledgeBeta2Opening(userId, "other-request");
    expect(readPendingBeta2Opening(userId)).toEqual(pending);
    acknowledgeBeta2Opening(userId, result.requestId);
    expect(readPendingBeta2Opening(userId)).toBeNull();
  });
});

const refreshCatalogue = vi.hoisted(() => vi.fn());
vi.mock("./catalogue.beta2", () => ({ readBeta2Cards: refreshCatalogue }));
describe("Secret catalogue recovery", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem(key);
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: userId } } }, error: null });
    localStorage.setItem(key, JSON.stringify({ requestId, pack: "shonen", count: 1, reward: null, useBonus: false }));
  });
  afterEach(() => localStorage.removeItem(key));
  it.each([true, false])("recovers secret without another opening: %s", async (success) => {
    const secret: Card = { ...cards[0]!, id: "sukuna-secret", rarity: "secrete" };
    const result = receipt(null);
    result.cards[4] = { ...result.cards[4]!, card_id: secret.id, new_discovery: true, new_to_collection: true };
    mocks.openBoosters.mockResolvedValue(result);
    if (success) {
      refreshCatalogue.mockResolvedValue([...cards, secret]);
      const opening = await executeBeta2Opening(userId, "shonen", 1, null, cards);
      expect(opening.pulled[4]?.card).toEqual(secret);
    } else {
      refreshCatalogue.mockRejectedValue(new Error("Catalogue indisponible"));
      await expect(executeBeta2Opening(userId, "shonen", 1, null, cards)).rejects.toThrow("Catalogue indisponible");
    }
    expect(refreshCatalogue).toHaveBeenCalledTimes(1);
    expect(mocks.openBoosters).toHaveBeenCalledTimes(1);
    expect(readPendingBeta2Opening(userId)?.requestId).toBe(requestId);
  });
});
