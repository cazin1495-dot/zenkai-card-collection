import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { exchange } = vi.hoisted(() => ({
  exchange: vi.fn(),
}));

vi.mock("./auth-client", () => ({
  getZenkaiAuth: () => ({
    exchangeCodeForSession: exchange,
  }),
}));

describe("Retours authentification Beta2", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.stubEnv("MODE", "beta2");
    window.history.replaceState(null, "", "/auth");

    exchange.mockResolvedValue({
      data: { session: { access_token: "test" } },
      error: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.history.replaceState(null, "", "/");
  });

  it("ignore une URL sans code", async () => {
    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await complete()).toBe("none");
    expect(exchange).not.toHaveBeenCalled();
  });

  it("accepte un code valide et nettoie URL", async () => {
    window.history.replaceState(null, "", "/auth?code=valid");

    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await complete()).toBe("confirmed");
    expect(exchange).toHaveBeenCalledWith("valid");
    expect(window.location.search).toBe("");
  });

  it("refuse un code expire", async () => {
    exchange.mockResolvedValue({
      data: { session: null },
      error: new Error("Expired"),
    });

    window.history.replaceState(null, "", "/auth?code=expired");

    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await complete()).toBe("failed");
    expect(window.location.search).toBe("");
  });

  it("refuse les anciens tokens dans URL", async () => {
    window.history.replaceState(
      null, "", "/auth#access_token=legacy"
    );

    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await complete()).toBe("failed");
    expect(exchange).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
  });

  it("refuse les retours avec erreur", async () => {
    window.history.replaceState(
      null, "", "/auth?error=access_denied"
    );

    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await complete()).toBe("failed");
    expect(exchange).not.toHaveBeenCalled();
  });

  it("ne traite pas deux fois le meme code simultanement", async () => {
    window.history.replaceState(null, "", "/auth?code=once");

    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await Promise.all([
      complete(),
      complete(),
    ])).toEqual(["confirmed", "confirmed"]);

    expect(exchange).toHaveBeenCalledTimes(1);
  });

  it("accepte un nouveau lien apres le premier", async () => {
    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    window.history.replaceState(null, "", "/auth?code=first");
    expect(await complete()).toBe("confirmed");

    window.history.replaceState(null, "", "/auth?code=second");
    expect(await complete()).toBe("confirmed");

    expect(exchange).toHaveBeenCalledTimes(2);
    expect(exchange).toHaveBeenLastCalledWith("second");
  });

  it("preserve environnement historique", async () => {
    vi.stubEnv("MODE", "development");

    window.history.replaceState(null, "", "/auth?code=legacy");

    const { completeBeta2EmailCallback: complete } =
      await import("./auth-callback.beta2");

    expect(await complete()).toBe("none");
    expect(exchange).not.toHaveBeenCalled();
  });
});
