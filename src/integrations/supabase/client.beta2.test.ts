import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate } = vi.hoisted(() => ({
  mockCreate: vi.fn(() => ({ auth: {} })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: mockCreate,
}));

describe("Isolation du client Beta2", () => {
  beforeEach(() => {
    vi.resetModules();
    mockCreate.mockClear();
    vi.stubGlobal("window", {});
    vi.stubEnv("MODE", "beta2");
    vi.stubEnv(
      "VITE_SUPABASE_URL",
      "https://bhrmgwfwvnlhzztyihbl.supabase.co"
    );
    vi.stubEnv(
      "VITE_SUPABASE_PUBLISHABLE_KEY",
      "sb_publishable_test"
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });


  it("bloque le client Supabase historique en Beta2", async () => {
    const { supabase } = await import("./client");
    expect(() => supabase.auth).toThrow(
      "Client Supabase historique interdit en mode Beta2."
    );
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("connecte la Bourse exclusivement a Beta2", async () => {
    vi.stubEnv("VITE_BOURSE_SUPABASE_URL", "https://legacy.example");
    vi.stubEnv("VITE_BOURSE_SUPABASE_KEY", "sb_publishable_legacy");

    const { getBourseClient } = await import("../../lib/market-quotes");
    getBourseClient();

    expect(mockCreate).toHaveBeenCalledWith(
      "https://bhrmgwfwvnlhzztyihbl.supabase.co",
      "sb_publishable_test",
      expect.objectContaining({
        auth: expect.objectContaining({
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: "zenkai-beta2-bourse-readonly",
        }),
      })
    );
  });

  it("refuse une mauvaise destination Bourse Beta2", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://legacy.example");

    const { getBourseClient } = await import("../../lib/market-quotes");

    expect(() => getBourseClient()).toThrow(
      "Destination Bourse Beta2 incorrecte."
    );

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("refuse le mode historique", async () => {
    vi.stubEnv("MODE", "development");
    const { getBeta2Client } = await import("./client.beta2");
    expect(() => getBeta2Client()).toThrow();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("refuse une autre base", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://other.example");
    const { getBeta2Client } = await import("./client.beta2");
    expect(() => getBeta2Client()).toThrow();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("refuse une cle secrete", async () => {
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_secret_test");
    const { getBeta2Client } = await import("./client.beta2");
    expect(() => getBeta2Client()).toThrow();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("refuse une utilisation serveur", async () => {
    vi.stubGlobal("window", undefined);
    const { getBeta2Client } = await import("./client.beta2");
    expect(() => getBeta2Client()).toThrow();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("utilise une session Beta2 independante", async () => {
    const { getBeta2Client, BETA2_AUTH_STORAGE_KEY } =
      await import("./client.beta2");

    expect(getBeta2Client()).toBe(getBeta2Client());
    expect(mockCreate).toHaveBeenCalledTimes(1);

    expect(mockCreate).toHaveBeenCalledWith(
      "https://bhrmgwfwvnlhzztyihbl.supabase.co",
      "sb_publishable_test",
      expect.objectContaining({
        auth: expect.objectContaining({
          storageKey: BETA2_AUTH_STORAGE_KEY,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: "pkce",
        }),
      })
    );
  });
});
