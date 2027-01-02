import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseRenaissanceQuoteV5, readRenaissanceQuoteV5, renaissanceQuoteV5Query } from "./renaissance-quote-v5.beta2";
import { renaissanceQuoteQuery } from "./renaissance-quote.beta2";

const m = vi.hoisted(() => ({ getSession: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({ auth: { getSession: m.getSession }, rpc: m.rpc }),
}));

const fixture = () => ({
  preview_only: true, execution_enabled: false, xp: 0, bonus_vip: 0, copies_invalides: 0,
  rang_actuel: 0, rang_suivant: 1, conditions_remplies: true,
  copies_total: 2, copies_sacrifiables: 1, copies_protegees: 1, copies_verrouillees: 0,
  zen_total: 4, zen_creditable: 4, zen_differe: 0,
  groupes: [
    { category: "classic", rarity: "commune", copies: 1, locked_copies: 0, invalid_prices: 0, zen: 4 },
    { category: "event", rarity: "mythique", copies: 1, locked_copies: 0, invalid_prices: 0, zen: 0 },
  ],
  zen_prestige: 50000, bonus_boosters: 10, zen_total_v5: 50004,
  zen_creditable_v5: 50004, zen_differe_v5: 0, quote_token: "a".repeat(64),
});
const session = (id: string) => ({ data: { session: { user: { id } } }, error: null });

beforeEach(() => {
  m.getSession.mockReset().mockResolvedValue(session("a"));
  m.rpc.mockReset().mockResolvedValue({ data: fixture(), error: null });
});

describe("Devis Renaissance V5 verrouillé", () => {
  it.each([[0,50000,10],[1,100000,20],[2,150000,30],[3,250000,40],[4,500000,50]] as const)(
    "valide les récompenses du rang suivant %s", (rank, zen, bonus) => {
      const q = parseRenaissanceQuoteV5({
        ...fixture(), rang_actuel: rank, rang_suivant: rank+1, zen_prestige: zen,
        bonus_boosters: bonus, zen_total_v5: zen+4, zen_creditable_v5: zen+4,
      });
      expect(q.zen_prestige).toBe(zen);
      expect(q.bonus_boosters).toBe(bonus);
      expect(q.zen_total_v5).toBe(zen+4);
      expect(q.quote_token).toBe("a".repeat(64));
    }
  );
  it("valide le rang maximum sans bonus ni jeton", () => {
    const q = parseRenaissanceQuoteV5({
      ...fixture(), rang_actuel: 5, rang_suivant: null, conditions_remplies: false,
      zen_prestige: 0, bonus_boosters: 0, zen_total_v5: 4, zen_creditable_v5: 4, quote_token: null,
    });
    expect(q.rang_suivant).toBeNull();
    expect(q.zen_prestige).toBe(0);
  });
  it("accepte un devis non éligible, sans jeton", () => {
    expect(parseRenaissanceQuoteV5({ ...fixture(), conditions_remplies: false, quote_token: null }).conditions_remplies).toBe(false);
  });
  it("valide une compensation et le prestige partiellement différés", () => {
    const q = parseRenaissanceQuoteV5({
      ...fixture(), zen_creditable: 3, zen_differe: 1, zen_creditable_v5: 3, zen_differe_v5: 50001,
    });
    expect(q.zen_differe_v5).toBe(50001);
  });
  it("valide le prestige seul partiellement différé", () => {
    const q = parseRenaissanceQuoteV5({ ...fixture(), zen_creditable_v5: 40000, zen_differe_v5: 10004 });
    expect(q.zen_creditable_v5).toBe(40000);
  });
  it.each([
    { execution_enabled: "true" }, { preview_only: false }, { rang_actuel: 1 }, { rang_actuel: -1 },
    { zen_prestige: 1 }, { bonus_boosters: 11 }, { zen_total_v5: 50005 },
    { zen_creditable_v5: 50005 }, { zen_differe_v5: 1 }, { quote_token: null },
    { quote_token: "A".repeat(64) }, { quote_token: "a".repeat(63) },
    { conditions_remplies: false }, { copies_invalides: 1 }, { xp: 1 },
    { zen_creditable_v5: 3, zen_differe_v5: 50001 },
    { zen_creditable: 3, zen_differe: 1, zen_creditable_v5: 4, zen_differe_v5: 50000 },
    { zen_total_v5: Number.MAX_SAFE_INTEGER+1 },
  ])("rejette une réponse incohérente %#", patch => {
    expect(() => parseRenaissanceQuoteV5({ ...fixture(), ...patch })).toThrow();
  });
  it("rejette une ancienne réponse sans champs V5", () => {
    const v4: Record<string, unknown> = fixture();
    delete v4["rang_actuel"];
    expect(() => parseRenaissanceQuoteV5(v4)).toThrow();
  });
  it("conserve un favori sans compensation, avec le prestige V5 inchangé", () => {
    const f = fixture();
    f.groupes[1] = { ...f.groupes[1]!, category: "favorite" };
    expect(parseRenaissanceQuoteV5(f)).toMatchObject({
      copies_protegees: 1, copies_sacrifiables: 1, zen_total: 4, zen_prestige: 50000, zen_total_v5: 50004,
    });
    f.groupes[1].zen = 1;
    expect(() => parseRenaissanceQuoteV5(f)).toThrow();
  });
  it("rejette une rémunération de carte Noël", () => {
    const f = fixture();
    f.groupes[1]!.zen = 1;
    expect(() => parseRenaissanceQuoteV5(f)).toThrow();
  });
  it("appelle uniquement la RPC de consultation sans argument", async () => {
    expect((await readRenaissanceQuoteV5("a")).zen_total_v5).toBe(50004);
    expect(m.rpc).toHaveBeenCalledExactlyOnceWith("renaissance_quote_v5");
  });
  it("refuse un compte différent avant RPC", async () => {
    await expect(readRenaissanceQuoteV5("b")).rejects.toThrow();
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("refuse un changement de session pendant la lecture", async () => {
    m.getSession.mockResolvedValueOnce(session("a")).mockResolvedValueOnce(session("b"));
    await expect(readRenaissanceQuoteV5("a")).rejects.toThrow();
  });
  it("ne bascule pas vers V4 en cas d'erreur serveur", async () => {
    m.rpc.mockResolvedValue({ data: null, error: new Error("Indisponible") });
    await expect(readRenaissanceQuoteV5("a")).rejects.toThrow();
    expect(m.rpc).toHaveBeenCalledExactlyOnceWith("renaissance_quote_v5");
  });
  it("isole V4, V5 et les comptes, sans polling ni nouvelle tentative", () => {
    const q = renaissanceQuoteV5Query("a");
    expect(q.queryKey).not.toEqual(renaissanceQuoteV5Query("b").queryKey);
    expect(q.queryKey).not.toEqual(renaissanceQuoteQuery("a").queryKey);
    expect(q.retry).toBe(false);
    expect(q.refetchInterval).toBe(false);
    expect(q.refetchOnWindowFocus).toBe(false);
    expect(q.refetchOnReconnect).toBe(false);
    expect(q.gcTime).toBe(0);
  });
});
