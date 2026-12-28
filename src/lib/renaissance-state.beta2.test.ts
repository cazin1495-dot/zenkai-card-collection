import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseRenaissanceState, readRenaissanceState, renaissanceStateQuery } from "./renaissance-state.beta2";
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ auth: { getSession: mocks.getSession }, rpc: mocks.rpc }) }));
const thresholds = [[25,20,15,10,5,2], [30,25,20,15,8,4], [40,35,25,20,12,6], [50,45,35,30,18,10], [60,55,45,40,25,15]] as const;
function fixture(rang = 0, cycle = 17209) {
  const suivant = rang < 5 ? rang + 1 : null;
  const requis = suivant === null ? null : [2000,3000,4000,5000,7500][rang]!;
  const ok = requis !== null && cycle >= requis;
  return { preview_only: true, execution_enabled: false, rang_actuel: rang, rang_simule: suivant, rang_suivant: suivant, rang_maximum_atteint: rang === 5, niveau: 350, niveau_requis: suivant === null ? null : 350, niveau_valide: suivant !== null, boosters_historiques: 17209, boosters_cycle: cycle, boosters_requis: requis, boosters_valides: ok, collection_validee: suivant !== null, transactions_valides: true, conditions_remplies: ok, ventes_actives: 0, encheres_engagees: 0, echanges_en_cours: 0,
    collection: ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"].map((rarete, index) => {
      const objectif = suivant === null ? null : thresholds[rang]![index]!;
      return { rarete, total: 100, possedees: 60, objectif, necessaires: objectif, manquantes: objectif === null ? null : 0, condition_validee: objectif !== null, pourcentage: 60 };
    }) };
}
const session = (id: string) => ({ data: { session: { user: { id } } }, error: null });
beforeEach(() => {
  mocks.getSession.mockReset().mockResolvedValue(session("a"));
  mocks.rpc.mockReset().mockResolvedValue({ data: fixture(), error: null });
});
describe("Renaissance : contrat de consultation V3", () => {
  it("valide les données et conserve seulement les compteurs nécessaires", () => {
    const result = parseRenaissanceState(fixture());
    expect(result.niveau).toBe(350);
    expect(result.collection).toHaveLength(6);
    expect(result.boosters_historiques).toBe(17209);
    expect(result.boosters_cycle).toBe(17209);
    expect(result.rang_actuel).toBe(0);
    expect(result.rang_suivant).toBe(1);
    expect(result.conditions_remplies).toBe(true);
  });
  it.each([null, {}, { ...fixture(), execution_enabled: true }, { ...fixture(), rang_actuel: 6 }, { ...fixture(), boosters_cycle: 0 }, { ...fixture(), boosters_historiques: "17209" }, { ...fixture(), ventes_actives: -1 }, { ...fixture(), niveau: 351 }])("rejette une réponse invalide %#", value => {
    expect(() => parseRenaissanceState(value)).toThrow("Réponse Renaissance invalide.");
  });
  it.each([0,1,2,3,4,5])("valide le contrat de chaque rang %i", rang => {
    const result = parseRenaissanceState(fixture(rang, rang === 0 ? 17209 : 0));
    expect(result.rang_actuel).toBe(rang);
    expect(result.rang_suivant).toBe(rang === 5 ? null : rang + 1);
    expect(result.boosters_cycle).toBe(rang === 0 ? 17209 : 0);
    expect(result.conditions_remplies).toBe(rang === 0);
  });
  it("valide la frontière du compteur du deuxième cycle", () => {
    expect(parseRenaissanceState(fixture(1,2999)).conditions_remplies).toBe(false);
    expect(parseRenaissanceState(fixture(1,3000)).conditions_remplies).toBe(true);
  });
  it.each(["conditions_remplies", "boosters_valides", "collection_validee", "transactions_valides", "niveau_valide"] as const)("rejette un indicateur serveur incohérent %s", key => {
    expect(() => parseRenaissanceState({ ...fixture(), [key]: false })).toThrow();
  });
  it("rejette les anciens seuils", () => {
    const value = fixture();
    Object.assign(value.collection[0]!, { objectif: 60, necessaires: 60 });
    expect(() => parseRenaissanceState(value)).toThrow("Réponse Renaissance invalide.");
  });
  it("rejette un ancien contrat, un cycle supérieur à l'historique et un rang suivant erroné", () => {
    expect(() => parseRenaissanceState({ ...fixture(), rang_actuel: null, boosters_cycle: null })).toThrow();
    expect(() => parseRenaissanceState(fixture(1,17210))).toThrow();
    expect(() => parseRenaissanceState({ ...fixture(), rang_suivant: 2 })).toThrow();
  });
  it("rejette une validation globale malgré une transaction en cours", () => {
    expect(() => parseRenaissanceState({ ...fixture(), ventes_actives: 1, transactions_valides: false })).toThrow();
    expect(parseRenaissanceState({ ...fixture(), ventes_actives: 1, transactions_valides: false, conditions_remplies: false }).conditions_remplies).toBe(false);
  });
  it("rejette une rareté manquante ou répétée", () => {
    const value = fixture();
    value.collection[0] = { ...value.collection[1]! };
    expect(() => parseRenaissanceState(value)).toThrow();
  });
  it("rejette un nombre possédé supérieur au catalogue", () => {
    const value = fixture();
    value.collection[0]!.possedees = 101;
    expect(() => parseRenaissanceState(value)).toThrow();
  });
  it("rejette un seuil serveur incohérent", () => {
    const value = fixture();
    value.collection[0]!.condition_validee = false;
    expect(() => parseRenaissanceState(value)).toThrow();
  });
  it("accepte un catalogue vide sans valider le seuil", () => {
    const value = fixture();
    Object.assign(value.collection[0]!, { total: 0, possedees: 0, necessaires: 0, manquantes: 0, condition_validee: false, pourcentage: null });
    value.collection_validee = false;
    value.conditions_remplies = false;
    expect(parseRenaissanceState(value).collection[0]?.total).toBe(0);
  });
  it("appelle exclusivement la RPC de consultation sans identifiant", async () => {
    expect((await readRenaissanceState("a")).niveau).toBe(350);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("renaissance_state_v3");
  });
  it("refuse une session absente ou différente avant la RPC", async () => {
    mocks.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await expect(readRenaissanceState("a")).rejects.toThrow();
    await expect(readRenaissanceState("b")).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejette la réponse si le compte a changé pendant la RPC", async () => {
    mocks.getSession.mockResolvedValueOnce(session("a")).mockResolvedValueOnce(session("b"));
    await expect(readRenaissanceState("a")).rejects.toThrow();
  });
  it("propage une erreur serveur", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: new Error("RPC indisponible") });
    await expect(readRenaissanceState("a")).rejects.toThrow("RPC indisponible");
  });
  it("sépare les caches et désactive les relances automatiques", () => {
    expect(renaissanceStateQuery("a").queryKey).not.toEqual(renaissanceStateQuery("b").queryKey);
    expect(renaissanceStateQuery("a").retry).toBe(false);
    expect(renaissanceStateQuery("a").refetchOnWindowFocus).toBe(false);
  });
});
