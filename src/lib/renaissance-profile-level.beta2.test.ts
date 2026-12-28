import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseRenaissanceProfileLevel, readRenaissanceProfileLevel,
  renaissanceProfileLevelQuery, resolveRenaissanceAppearanceLevel,
} from "./renaissance-profile-level.beta2";
import { PROFILE_COSMETICS, getShowcaseCapacity } from "./profile-cosmetics";

const m = vi.hoisted(() => ({ getSession: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({ auth: { getSession: m.getSession }, rpc: m.rpc }),
}));
const session = (id: string) => ({ data: { session: { user: { id } } }, error: null });

beforeEach(() => {
  m.getSession.mockReset().mockResolvedValue(session("a"));
  m.rpc.mockReset().mockResolvedValue({ data: { level: 1, effective_level: 350 }, error: null });
});

describe("Niveau d'apparence Renaissance V5", () => {
  it.each([1, 45, 90, 210, 315, 349, 350])("respecte le niveau réel %s sans Renaissance", level => {
    const data = parseRenaissanceProfileLevel({ level, effective_level: level });
    expect(resolveRenaissanceAppearanceLevel(level, data)).toBe(level);
  });
  it("conserve tous les cosmétiques et les 12 emplacements au niveau 1", () => {
    const data = parseRenaissanceProfileLevel({ level: 1, effective_level: 350 });
    const effective = resolveRenaissanceAppearanceLevel(1, data)!;
    expect(effective).toBe(350);
    expect(PROFILE_COSMETICS.filter(item => effective >= item.level)).toHaveLength(18);
    expect(getShowcaseCapacity([45,90,210,315].filter(n => n <= effective).length)).toBe(12);
  });
  it("ne fige pas les niveaux ordinaires dans le cache d'apparence", () => {
    const data = parseRenaissanceProfileLevel({ level: 12, effective_level: 12 });
    expect(resolveRenaissanceAppearanceLevel(45, data)).toBe(45);
  });
  it("ne fabrique aucune autorisation sans lecture officielle", () => {
    expect(resolveRenaissanceAppearanceLevel(1, undefined)).toBeNull();
    expect(resolveRenaissanceAppearanceLevel(null, { level: 1, effective_level: 350 })).toBeNull();
  });
  it.each([
    null, [], {}, { level: 0, effective_level: 350 }, { level: 351, effective_level: 350 },
    { level: 1, effective_level: 200 }, { level: 200, effective_level: 1 },
    { level: 1.5, effective_level: 350 }, { level: 1, effective_level: "350" },
    { level: 1, effective_level: 350, coins: 123 },
  ])("rejette une réponse invalide %#", value => {
    expect(() => parseRenaissanceProfileLevel(value)).toThrow();
  });
  it("appelle uniquement la RPC personnelle sans argument", async () => {
    expect(await readRenaissanceProfileLevel("a")).toEqual({ level: 1, effective_level: 350 });
    expect(m.rpc).toHaveBeenCalledExactlyOnceWith("renaissance_profile_level_v5");
  });
  it("ne lit rien pour une session incorrecte", async () => {
    await expect(readRenaissanceProfileLevel("b")).rejects.toThrow();
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("rejette le changement de compte après RPC", async () => {
    m.getSession.mockResolvedValueOnce(session("a")).mockResolvedValueOnce(session("b"));
    await expect(readRenaissanceProfileLevel("a")).rejects.toThrow();
  });
  it("ne remplace pas une erreur par une donnée fictive", async () => {
    m.rpc.mockResolvedValue({ data: null, error: new Error("Indisponible") });
    await expect(readRenaissanceProfileLevel("a")).rejects.toThrow();
  });
  it("isole les comptes sans polling", () => {
    const q = renaissanceProfileLevelQuery("a");
    expect(q.queryKey).not.toEqual(renaissanceProfileLevelQuery("b").queryKey);
    expect(q.retry).toBe(false);
    expect(q.refetchInterval).toBe(false);
    expect(q.gcTime).toBe(0);
  });
});
