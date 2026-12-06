import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { mockLovable, mockSupabase } = vi.hoisted(() => ({
  mockLovable: vi.fn(),
  mockSupabase: vi.fn(),
}));

vi.mock("@/integrations/lovable/index", () => ({
  lovable: {
    auth: { signInWithOAuth: mockLovable },
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { signInWithOAuth: mockSupabase },
  },
}));

import {
  canUseLocalGuestMode,
  isLocalGuestMode,
  setLocalGuestMode,
  connexionDeveloppeur,
  signInWithGoogle,
} from "./auth";

const KEY = "zenkai:local-guest";

describe("Isolation du mode invite Beta2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("MODE", "beta2");
    vi.stubEnv("DEV", true);
    localStorage.removeItem(KEY);
  });

  afterEach(() => {
    localStorage.removeItem(KEY);
    vi.unstubAllEnvs();
  });

  it("interdit le mode invite meme en developpement", () => {
    expect(canUseLocalGuestMode()).toBe(false);
  });

  it("ignore et conserve une ancienne session invite", () => {
    localStorage.setItem(KEY, "true");

    expect(isLocalGuestMode()).toBe(false);

    setLocalGuestMode(false);

    expect(localStorage.getItem(KEY)).toBe("true");
  });

  it("interdit la creation d'une session locale", () => {
    setLocalGuestMode(true);
    connexionDeveloppeur();

    expect(localStorage.getItem(KEY)).toBeNull();
    expect(isLocalGuestMode()).toBe(false);
  });

  it("interdit les anciennes connexions Google", async () => {
    await expect(signInWithGoogle()).rejects.toThrow(
      "Connexion Google Beta2 non configuree."
    );

    expect(mockLovable).not.toHaveBeenCalled();
    expect(mockSupabase).not.toHaveBeenCalled();
  });

  it("preserve le mode invite historique", () => {
    vi.stubEnv("MODE", "development");

    expect(canUseLocalGuestMode()).toBe(true);

    setLocalGuestMode(true);
    expect(isLocalGuestMode()).toBe(true);

    setLocalGuestMode(false);
    expect(isLocalGuestMode()).toBe(false);
  });
});
