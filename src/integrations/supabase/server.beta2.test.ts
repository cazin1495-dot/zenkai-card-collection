import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { mockCreate, mockSession, mockRequest } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockSession: vi.fn(),
  mockRequest: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: mockCreate,
}));

vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => ({
    server: (handler: unknown) => ({ handler }),
    client: (handler: unknown) => ({ handler }),
  }),
}));

vi.mock("@tanstack/react-start/server", () => ({
  getRequest: mockRequest,
}));

vi.mock("./client", () => ({
  supabase: {
    auth: { getSession: mockSession },
  },
}));

type TestMiddleware = {
  handler: (args: {
    next: ReturnType<typeof vi.fn>;
  }) => Promise<unknown>;
};

const BETA2_URL =
  "https://bhrmgwfwvnlhzztyihbl.supabase.co";

describe("Protection serveur Beta2", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("MODE", "beta2");
    vi.stubEnv("SUPABASE_URL", "https://legacy.example");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("bloque le client administrateur en Beta2", async () => {
    const { supabaseAdmin } = await import("./client.server");

    expect(() => supabaseAdmin.auth).toThrow(
      "Client administrateur historique interdit en Beta2."
    );

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("bloque le client admin si URL Beta2 hors mode Beta2", async () => {
    vi.stubEnv("MODE", "development");
    vi.stubEnv("SUPABASE_URL", BETA2_URL);

    const { supabaseAdmin } = await import("./client.server");

    expect(() => supabaseAdmin.auth).toThrow(
      "Client administrateur historique interdit en Beta2."
    );

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("bloque authentification serveur historique", async () => {
    const { requireSupabaseAuth } =
      await import("./auth-middleware");

    const next = vi.fn();
    const middleware =
      requireSupabaseAuth as unknown as TestMiddleware;

    await expect(middleware.handler({ next })).rejects.toThrow(
      "Authentification serveur historique interdite en Beta2."
    );

    expect(next).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("bloque authentification si URL Beta2 hors mode Beta2", async () => {
    vi.stubEnv("MODE", "development");
    vi.stubEnv("SUPABASE_URL", BETA2_URL);

    const { requireSupabaseAuth } =
      await import("./auth-middleware");

    const next = vi.fn();
    const middleware =
      requireSupabaseAuth as unknown as TestMiddleware;

    await expect(middleware.handler({ next })).rejects.toThrow(
      "Authentification serveur historique interdite en Beta2."
    );

    expect(next).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("bloque la transmission des anciennes sessions", async () => {
    const { attachSupabaseAuth } =
      await import("./auth-attacher");

    const next = vi.fn();
    const middleware =
      attachSupabaseAuth as unknown as TestMiddleware;

    await expect(middleware.handler({ next })).rejects.toThrow(
      "Transmission de session historique interdite en Beta2."
    );

    expect(mockSession).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
