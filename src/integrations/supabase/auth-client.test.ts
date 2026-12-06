import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { legacyAuth, beta2Auth, mockBeta2 } = vi.hoisted(() => {
  const legacyAuth = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
  };

  const beta2Auth = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
  };

  return {
    legacyAuth,
    beta2Auth,
    mockBeta2: vi.fn(() => ({ auth: beta2Auth })),
  };
});

vi.mock("./client", () => ({
  supabase: { auth: legacyAuth },
}));

vi.mock("./client.beta2", () => ({
  getBeta2Client: mockBeta2,
}));

import { getZenkaiAuth } from "./auth-client";

describe("Selection authentification Zenkai", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("MODE", "beta2");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("selectionne exclusivement Beta2", () => {
    expect(getZenkaiAuth()).toBe(beta2Auth);
    expect(mockBeta2).toHaveBeenCalledTimes(1);
  });

  it("conserve le client historique en developpement", () => {
    vi.stubEnv("MODE", "development");
    expect(getZenkaiAuth()).toBe(legacyAuth);
    expect(mockBeta2).not.toHaveBeenCalled();
  });

  it("conserve le client historique en production", () => {
    vi.stubEnv("MODE", "production");
    expect(getZenkaiAuth()).toBe(legacyAuth);
    expect(mockBeta2).not.toHaveBeenCalled();
  });

  it("dirige inscription et connexion vers Beta2", async () => {
    const credentials = {
      email: "test@example.invalid",
      password: "TestPassword123!",
    };

    await getZenkaiAuth().signUp(credentials);
    await getZenkaiAuth().signInWithPassword(credentials);

    expect(beta2Auth.signUp).toHaveBeenCalledWith(credentials);
    expect(beta2Auth.signInWithPassword).toHaveBeenCalledWith(credentials);

    expect(legacyAuth.signUp).not.toHaveBeenCalled();
    expect(legacyAuth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("deconnecte uniquement la session Beta2", async () => {
    await getZenkaiAuth().signOut();

    expect(beta2Auth.signOut).toHaveBeenCalledTimes(1);
    expect(legacyAuth.signOut).not.toHaveBeenCalled();
  });

  it("ne bascule jamais vers Lovable en cas erreur Beta2", () => {
    mockBeta2.mockImplementationOnce(() => {
      throw new Error("Beta2 indisponible");
    });

    expect(() => getZenkaiAuth()).toThrow("Beta2 indisponible");
    expect(legacyAuth.signUp).not.toHaveBeenCalled();
    expect(legacyAuth.signInWithPassword).not.toHaveBeenCalled();
  });
});
