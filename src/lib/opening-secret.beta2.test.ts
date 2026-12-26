// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "./cards";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn(), openBoosters: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ rpc: mocks.rpc, auth: { getSession: mocks.getSession } }) }));
vi.mock("./economy.beta2", () => ({ openBeta2Boosters: mocks.openBoosters }));
import { acknowledgeBeta2Opening, executeBeta2Opening, isRewardSeal, parseBeta2Opening, readPendingBeta2Opening } from "./opening.beta2";
const user = "secret-seal-player";
const request = { requestId: "secret-seal-test", pack: "shonen", count: 1, reward: "sceau_secret", useBonus: false };
const cards: Card[] = (["commune", "non_commune", "rare", "epique", "secrete"] as const).map((rarity, i) => ({ id: i === 4 ? "sukuna-secret" : `seal-card-${i}`, name: `Card ${i}`, title: "", description: "", sort_order: i, rarity }));
function receipt(requestId = request.requestId) {
  return { request_id: requestId, consumed_reward: "sceau_secret", opened: 1, zen_cost: 0, stock_used: 0, bonus_used: 0, booster_xp: 0,
    discovery_xp: 10400, discoveries: { commune: 1, non_commune: 1, rare: 1, epique: 1, secrete: 1 },
    cards: cards.map((card, i) => ({ user_card_id: `copy-${i}`, card_id: card.id, custom_transcendance: false, new_discovery: true, new_to_collection: true })) };
}
describe("Sceau Secret : contrat serveur et reprise", () => {
  beforeEach(() => { localStorage.clear(); vi.resetAllMocks(); mocks.getSession.mockResolvedValue({ data: { session: { user: { id: user } } }, error: null }); });
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
  it("reconnait le sceau et respecte les cinq positions et les 10400 XP", () => {
    expect(isRewardSeal("sceau_secret")).toBe(true);
    const result = parseBeta2Opening(receipt(), request, cards);
    expect(result.pulled.map(p => p.card.rarity)).toEqual(cards.map(c => c.rarity));
    expect(result.ghostCards).toEqual([]);
    expect(result.sealSummary).toEqual({ reward: "sceau_secret", cardCount: 5, discoveryXp: 10400, discoveries: receipt().discoveries });
  });
  it("accepte la Duo Secrete dans le Sceau Secret", () => {
    const duo: Card = { ...cards[4]!, id: "izuku-katsuki-duo-secret" };
    const r = receipt(); r.cards[4]!.card_id = duo.id;
    expect(parseBeta2Opening(r, request, [...cards.slice(0, 4), duo]).sealSummary?.discoveryXp).toBe(10400);
  });
  it("accepte la Duo Secrete uniquement dans le Pack Duo hors sceau", () => {
    const duo: Card = { ...cards[4]!, id: "izuku-katsuki-duo-secret" };
    const r = receipt(); r.cards[4]!.card_id = duo.id;
    const catalog = [...cards.slice(0, 4), duo];
    const normal = { ...r, pack: "duo", consumed_reward: null, zen_cost: 250, booster_xp: 50 };
    const pending = { ...request, pack: "duo", reward: null };
    expect(parseBeta2Opening(normal, pending, catalog).pulled[4]?.card.id).toBe(duo.id);
    expect(() => parseBeta2Opening({ ...normal, pack: "zenkai" }, { ...pending, pack: "zenkai" }, catalog)).toThrow("Duo Secrete hors obtention autorisee");
    r.cards[3]!.card_id = duo.id;
    expect(() => parseBeta2Opening({ ...normal, cards: r.cards }, pending, catalog)).toThrow();
  });
  it("accepte une decouverte historique sans regagner les XP", () => {
    const r = receipt(); r.cards[4]!.new_discovery = false;
    r.discovery_xp = 400; const { secrete: _, ...discoveries } = r.discoveries;
    expect(parseBeta2Opening({ ...r, discoveries }, request, cards).sealSummary?.discoveryXp).toBe(400);
  });
  it("refuse une secrete deja possedee", () => { const r = receipt(); r.cards[4]!.new_to_collection = false; expect(() => parseBeta2Opening(r, request, cards)).toThrow(); });
  it("refuse une secrete qui n'est pas en derniere position", () => { const r = receipt(); r.cards.reverse(); expect(() => parseBeta2Opening(r, request, cards)).toThrow(); });
  it("refuse un recu marque Ghost Pack", () => { expect(() => parseBeta2Opening({ ...receipt(), ghost_pack: true }, request, cards)).toThrow(); });
  it("refuse un bilan XP ou un cout incorrect", () => { expect(() => parseBeta2Opening({ ...receipt(), discovery_xp: 1 }, request, cards)).toThrow(); expect(() => parseBeta2Opening({ ...receipt(), zen_cost: 1 }, request, cards)).toThrow(); });
  it("refuse une quantite multiple", async () => { await expect(executeBeta2Opening(user, "shonen", 5, "sceau_secret", cards)).rejects.toThrow(); expect(mocks.rpc).not.toHaveBeenCalled(); });
  it("utilise uniquement la RPC dediee et conserve le meme identifiant au rejeu", async () => {
    mocks.rpc.mockImplementation(async (_name, args) => ({ data: receipt(args._request_id), error: null }));
    const first = await executeBeta2Opening(user, "shonen", 1, "sceau_secret", cards);
    expect(readPendingBeta2Opening(user)?.requestId).toBe(first.requestId);
    const second = await executeBeta2Opening(user, "shonen", 1, "sceau_secret", cards);
    expect(second).toEqual(first);
    expect(mocks.rpc.mock.calls).toEqual([["redeem_secret_seal", { _request_id: first.requestId }], ["redeem_secret_seal", { _request_id: first.requestId }]]);
    expect(mocks.openBoosters).not.toHaveBeenCalled();
    acknowledgeBeta2Opening(user, first.requestId); expect(readPendingBeta2Opening(user)).toBeNull();
  });
  it("libere le recu apres refus serveur sans consommation", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "Toutes les cartes secretes disponibles sont deja possedees" } });
    await expect(executeBeta2Opening(user, "shonen", 1, "sceau_secret", cards)).rejects.toMatchObject({ code: "P0001" });
    expect(readPendingBeta2Opening(user)).toBeNull();
  });
  it("conserve le recu apres une erreur de transport", async () => { mocks.rpc.mockRejectedValue(new Error("offline")); await expect(executeBeta2Opening(user, "shonen", 1, "sceau_secret", cards)).rejects.toThrow("offline"); expect(readPendingBeta2Opening(user)?.reward).toBe("sceau_secret"); });
});
