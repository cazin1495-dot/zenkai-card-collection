import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseRenaissanceState, readRenaissanceState, renaissanceStateQuery } from "./renaissance-state.beta2";
const mocks = vi.hoisted(() => ({ getSession: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ auth: { getSession: mocks.getSession }, rpc: mocks.rpc }) }));
function fixture() {
  return { preview_only: true, execution_enabled: false, rang_actuel: null, rang_simule: 1, niveau: 350, niveau_requis: 350, niveau_valide: true, boosters_historiques: 17209, boosters_cycle: null, boosters_requis: 2000, seuil_historique_atteint: true, ventes_actives: 0, encheres_engagees: 0, echanges_en_cours: 0,
    collection: ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"].map((rarete, index) => ({ rarete, total: 100, possedees: 60, objectif: [25, 20, 15, 10, 5, 2][index]!, necessaires: [25, 20, 15, 10, 5, 2][index]!, manquantes: 0, condition_validee: true, pourcentage: 60 })) };
}
const session = (id: string) => ({ data: { session: { user: { id } } }, error: null });
beforeEach(() => {
  mocks.getSession.mockReset().mockResolvedValue(session("a"));
  mocks.rpc.mockReset().mockResolvedValue({ data: fixture(), error: null });
});
describe("Renaissance : contrat de consultation en transition", () => {
  it("valide les données et conserve seulement les compteurs nécessaires", () => {
    const result = parseRenaissanceState(fixture());
    expect(result.niveau).toBe(350);
    expect(result.collection).toHaveLength(6);
    expect(result.boosters_historiques).toBe(17209);
    expect(result).not.toHaveProperty("boosters_cycle");
  });
  it.each([null, {}, { ...fixture(), execution_enabled: true }, { ...fixture(), rang_actuel: 0 }, { ...fixture(), boosters_cycle: 0 }, { ...fixture(), boosters_historiques: "17209" }, { ...fixture(), ventes_actives: -1 }, { ...fixture(), niveau: 351 }])("rejette une réponse invalide %#", value => {
    expect(() => parseRenaissanceState(value)).toThrow("Réponse Renaissance invalide.");
  });
  it("accepte encore le contrat complet de la migration 194", () => {
    const value = fixture();
    value.collection.forEach((row, index) => {
      const objectif = [60, 55, 50, 40, 20, 10][index]!;
      Object.assign(row, { objectif, necessaires: objectif, manquantes: 0, condition_validee: true });
    });
    expect(parseRenaissanceState(value).collection).toHaveLength(6);
  });
  it("rejette un mélange des anciens et nouveaux seuils", () => {
    const value = fixture();
    Object.assign(value.collection[0]!, { objectif: 60, necessaires: 60 });
    expect(() => parseRenaissanceState(value)).toThrow("Réponse Renaissance invalide.");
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
    expect(parseRenaissanceState(value).collection[0]?.total).toBe(0);
  });
  it("appelle exclusivement la RPC de consultation sans identifiant", async () => {
    expect((await readRenaissanceState("a")).niveau).toBe(350);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("renaissance_state");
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
