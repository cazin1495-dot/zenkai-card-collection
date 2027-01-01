import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { executeBeta2Opening, readPendingBeta2Opening, acknowledgeBeta2Opening } from "./opening.beta2";
import type { Card } from "./cards";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), open: vi.fn(), preview: true, chapters: true }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ auth: { getSession: mocks.session }, rpc: mocks.rpc }) }));
vi.mock("./economy.beta2", () => ({ openBeta2Boosters: mocks.open }));
vi.mock("./manga-preview", () => ({ get mangaPreviewEnabled() { return mocks.preview; } }));
vi.mock("./manga-chapters-gate", () => ({ get mangaChaptersEnabled() { return mocks.chapters; }, get mangaEterniteEnabled() { return import.meta.env["VITE_BETA2_MANGA_APOTHEOSE"] === "1" && import.meta.env["VITE_BETA2_MANGA_ETERNITE"] === "1"; }, get mangaApotheoseEnabled() { return import.meta.env["VITE_BETA2_MANGA_APOTHEOSE"] === "1"; } }));
const userId = "awakening-routing-player";
const key = `zenkai:beta2:pending-opening:${userId}`;
const card: Card = { id: "route-card", name: "Route", title: "Test", description: "", rarity: "rare", sort_order: 1 };
const network = new Error("network lost");
const open = (pack = "zenkai", count = 1, reward: string | null = null, bonus = false) => executeBeta2Opening(userId, pack, count, reward, [card], bonus);
function receipt(args: { _request_id: string; _count: number }) {
  return { request_id: args._request_id, pack: "zenkai", opened: args._count, consumed_reward: null, zen_cost: args._count * 500, stock_used: 0, bonus_used: 0, booster_xp: args._count * 50, manga_in_slots_v1: true, manga_cards: [], manga_discovery_xp: 0, manga_eveil_cards: [], manga_eveil_discovery_xp: 0, cards: Array.from({length: args._count * 5}, (_, i) => ({ user_card_id: `copy-${i}`, card_id: card.id, booster_index: Math.floor(i / 5) + 1, card_index: i % 5 + 1, custom_transcendance: false, new_to_collection: false })) };
}
describe("Manga Awakening - activation explicite et routage persistant", () => {
  beforeEach(() => {
    vi.resetAllMocks(); localStorage.removeItem(key); mocks.preview = true; mocks.chapters = true;
    vi.stubEnv("VITE_BETA2_MANGA_SLOTS", "1"); vi.stubEnv("VITE_BETA2_MANGA_AWAKENING", "1");
    // Isolate V1 from the production V2/V3 environment.
    vi.stubEnv("VITE_BETA2_MANGA_APOTHEOSE", "0");
    vi.stubEnv("VITE_BETA2_MANGA_ETERNITE", "0");
    mocks.session.mockResolvedValue({ data: { session: { user: { id: userId } } }, error: null });
    mocks.open.mockRejectedValue(network); mocks.rpc.mockRejectedValue(network);
  });
  afterEach(() => { localStorage.removeItem(key); vi.unstubAllEnvs(); });
  it.each([1, 5, 10])("persiste Awakening avant envoi x%i et reprend sur le meme RPC", async count => {
    await expect(open("zenkai", count)).rejects.toThrow("network lost");
    const saved = readPendingBeta2Opening(userId)!;
    expect(saved).toMatchObject({ mangaReady: true, mangaChapters: true, mangaSlots: true, mangaAwakening: true });
    expect(saved.mangaApotheose).toBeUndefined();
    expect(saved.mangaEternite).toBeUndefined();
    const args = { _pack: "zenkai", _count: count, _request_id: saved.requestId, _use_bonus: false };
    vi.stubEnv("VITE_BETA2_MANGA_AWAKENING", "0"); vi.stubEnv("VITE_BETA2_MANGA_SLOTS", "0"); mocks.preview = false; mocks.chapters = false;
    mocks.open.mockImplementation(async a => receipt(a));
    const result = await open("zenkai", count);
    expect(result.requestId).toBe(saved.requestId); expect(result.pulled).toHaveLength(count * 5); expect(result.mangaAwakeningEvents).toEqual([]);
    expect(mocks.open).toHaveBeenNthCalledWith(1, args, true, true, true, true);
    expect(mocks.open).toHaveBeenNthCalledWith(2, args, true, true, true, true);
    expect(mocks.rpc).not.toHaveBeenCalled(); acknowledgeBeta2Opening(userId, saved.requestId); expect(readPendingBeta2Opening(userId)).toBeNull();
  });
  it.each([undefined, "0", "true"])("reste sur Slots sans activation exacte %s", async flag => {
    vi.stubEnv("VITE_BETA2_MANGA_AWAKENING", flag);
    await expect(open()).rejects.toThrow("network lost"); const saved = readPendingBeta2Opening(userId)!;
    expect(saved.mangaAwakening).toBeUndefined();
    expect(saved.mangaApotheose).toBeUndefined();
    expect(saved.mangaEternite).toBeUndefined();
    expect(mocks.open).toHaveBeenCalledWith({ _pack: "zenkai", _count: 1, _request_id: saved.requestId, _use_bonus: false }, true, true, true);
  });
  it.each(["slots", "chapters", "preview"])("respecte la dependance %s", async dependency => {
    if (dependency === "slots") vi.stubEnv("VITE_BETA2_MANGA_SLOTS", "0");
    else if (dependency === "chapters") mocks.chapters = false; else mocks.preview = false;
    await expect(open()).rejects.toThrow("network lost"); expect(readPendingBeta2Opening(userId)?.mangaAwakening).toBeUndefined();
  });
  it.each([{pack:"shonen",reward:null,bonus:false},{pack:"duo",reward:null,bonus:false},{pack:"zenkai",reward:"classique",bonus:false},{pack:"shonen",reward:null,bonus:true},{pack:"shonen",reward:"sceau_mythique",bonus:false}])("exclut les demandes $pack $reward $bonus", async ({pack,reward,bonus}) => {
    await expect(open(pack,1,reward,bonus)).rejects.toThrow("network lost"); expect(readPendingBeta2Opening(userId)?.mangaAwakening).toBeUndefined();
  });
  it("ne migre jamais une demande Slots en attente", async () => {
    const saved = { requestId: "old-slots", pack: "zenkai", count: 1, reward: null, useBonus: false, mangaReady: true, mangaChapters: true, mangaSlots: true };
    localStorage.setItem(key, JSON.stringify(saved)); mocks.open.mockImplementation(async a => receipt(a));
    expect((await open()).requestId).toBe(saved.requestId); expect(readPendingBeta2Opening(userId)).toEqual(saved);
    expect(mocks.open).toHaveBeenCalledWith({ _pack:"zenkai", _count:1, _request_id:saved.requestId, _use_bonus:false },true,true,true);
  });
  it("conserve une demande Awakening si le RPC est ferme, sans fallback", async () => {
    const error = { code: "42501", message: "permission denied" }; mocks.open.mockRejectedValueOnce(error);
    await expect(open()).rejects.toEqual(error); expect(readPendingBeta2Opening(userId)?.mangaAwakening).toBe(true); expect(mocks.open).toHaveBeenCalledTimes(1); expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe('Apotheose - routage V2', () => {
  beforeEach(() => {
    vi.resetAllMocks(); localStorage.removeItem(key); mocks.preview=true; mocks.chapters=true;
    vi.stubEnv('VITE_BETA2_MANGA_SLOTS','1'); vi.stubEnv('VITE_BETA2_MANGA_AWAKENING','1'); vi.stubEnv('VITE_BETA2_MANGA_APOTHEOSE','1');
    // V2 must remain independent of the V3 production flag.
    vi.stubEnv('VITE_BETA2_MANGA_ETERNITE','0');
    mocks.session.mockResolvedValue({data:{session:{user:{id:userId}}},error:null}); mocks.open.mockRejectedValue(network); mocks.rpc.mockRejectedValue(network);
  });
  afterEach(() => { localStorage.removeItem(key); vi.unstubAllEnvs(); });
  it.each(['zenkai','shonen'])('persiste V2 pour %s', async pack => {
    await expect(open(pack)).rejects.toThrow('network lost');
    const saved=readPendingBeta2Opening(userId)!;
    expect(saved.mangaApotheose).toBe(true);
    expect(saved.mangaEternite).toBeUndefined();
    const args={_pack:pack,_count:1,_request_id:saved.requestId,_use_bonus:false};
    expect(mocks.open).toHaveBeenNthCalledWith(1,args,true,true,true,pack==='zenkai',true);
    vi.stubEnv('VITE_BETA2_MANGA_APOTHEOSE','0');
    await expect(open(pack)).rejects.toThrow('network lost');
    expect(mocks.open).toHaveBeenNthCalledWith(2,args,true,true,true,pack==='zenkai',true);
    expect(readPendingBeta2Opening(userId)).toEqual(saved);
  });
  it('conserve une ancienne demande Slots',async()=>{
    const saved={requestId:'old-slots',pack:'zenkai',count:1,reward:null,useBonus:false,mangaReady:true,mangaChapters:true,mangaSlots:true};
    localStorage.setItem(key,JSON.stringify(saved));
    await expect(open()).rejects.toThrow('network lost');
    expect(mocks.open).toHaveBeenCalledWith({_pack:'zenkai',_count:1,_request_id:saved.requestId,_use_bonus:false},true,true,true);
  });
  it('ne bascule pas vers un ancien RPC si V2 est ferme',async()=>{
    const error={code:'42501',message:'permission denied'}; mocks.open.mockRejectedValueOnce(error);
    await expect(open()).rejects.toEqual(error);
    expect(readPendingBeta2Opening(userId)?.mangaApotheose).toBe(true);
    expect(mocks.open).toHaveBeenCalledTimes(1); expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("Eternite - routage V3", () => {
  beforeEach(() => {
    vi.resetAllMocks(); localStorage.removeItem(key); mocks.preview=true; mocks.chapters=true;
    for (const flag of ["SLOTS", "AWAKENING", "APOTHEOSE", "ETERNITE"]) vi.stubEnv("VITE_BETA2_MANGA_"+flag,"1");
    mocks.session.mockResolvedValue({data:{session:{user:{id:userId}}},error:null}); mocks.open.mockRejectedValue(network); mocks.rpc.mockRejectedValue(network);
  });
  afterEach(() => { localStorage.removeItem(key); vi.unstubAllEnvs(); });
  it.each(["zenkai","shonen"])("persiste V3 pour %s", async pack => {
    await expect(open(pack)).rejects.toThrow("network lost");
    const saved=readPendingBeta2Opening(userId)!;
    expect(saved.mangaEternite).toBe(true);
    const args={_pack:pack,_count:1,_request_id:saved.requestId,_use_bonus:false};
    expect(mocks.open).toHaveBeenNthCalledWith(1,args,true,true,true,pack==="zenkai",true,true);
    vi.stubEnv("VITE_BETA2_MANGA_ETERNITE","0");
    await expect(open(pack)).rejects.toThrow("network lost");
    expect(mocks.open).toHaveBeenNthCalledWith(2,args,true,true,true,pack==="zenkai",true,true);
    expect(readPendingBeta2Opening(userId)).toEqual(saved);
  });
});
