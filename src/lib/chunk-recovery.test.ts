import { describe, expect, it, vi } from "vitest";
import { tryChunkRecovery } from "./chunk-recovery";

const error = new Error(
  "error loading dynamically imported module"
);

function environment() {
  const storage = new Map<string, string>();

  return {
    location: {
      pathname: "/",
      search: "",
      hash: "",
      reload: vi.fn(),
    },
    navigator: { onLine: true },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    },
  };
}

describe("Zenkai chunk recovery", () => {
  it("recharge apres une erreur de module", () => {
    const env = environment();
    expect(tryChunkRecovery(error, env)).toBe(true);
    expect(env.location.reload).toHaveBeenCalledTimes(1);
  });

  it("bloque les rechargements consecutifs", () => {
    const env = environment();
    expect(tryChunkRecovery(error, env, 1000000)).toBe(true);
    expect(tryChunkRecovery(error, env, 1001000)).toBe(false);
    expect(env.location.reload).toHaveBeenCalledTimes(1);
  });

  it("autorise une nouvelle recuperation apres le delai", () => {
    const env = environment();
    expect(tryChunkRecovery(error, env, 1000000)).toBe(true);
    expect(tryChunkRecovery(error, env, 1120001)).toBe(true);
  });

  it("autorise un rechargement manuel pendant le delai, sans boucle automatique", () => {
    const env = environment();
    expect(tryChunkRecovery(error, env, 1000000)).toBe(true);
    expect(tryChunkRecovery(error, env, 1001000, true)).toBe(true);
    expect(tryChunkRecovery(error, env, 1002000)).toBe(false);
    expect(env.location.reload).toHaveBeenCalledTimes(2);
  });

  it("conserve les protections OAuth pour un rechargement manuel", () => {
    const env = environment();
    env.location.pathname = "/auth";
    expect(tryChunkRecovery(error, env, 1000000, true)).toBe(false);
    env.location.pathname = "/";
    env.location.search = "?code=test";
    expect(tryChunkRecovery(error, env, 1000000, true)).toBe(false);
    expect(env.location.reload).not.toHaveBeenCalled();
  });

  it("ne recharge pas une erreur ordinaire", () => {
    const env = environment();
    expect(tryChunkRecovery(new Error("SQL error"), env)).toBe(false);
  });

  it("protege la connexion Discord", () => {
    const env = environment();
    env.location.pathname = "/auth";
    expect(tryChunkRecovery(error, env)).toBe(false);
    expect(env.location.reload).not.toHaveBeenCalled();
  });

  it("protege les retours OAuth", () => {
    const env = environment();
    env.location.search = "?code=test";
    expect(tryChunkRecovery(error, env)).toBe(false);
  });

  it("ne recharge pas hors connexion", () => {
    const env = environment();
    env.navigator.onLine = false;
    expect(tryChunkRecovery(error, env)).toBe(false);
  });

  it("ne recharge pas si le stockage est indisponible", () => {
    const env = environment();
    env.sessionStorage.setItem = () => {
      throw new Error("Storage unavailable");
    };
    expect(tryChunkRecovery(error, env)).toBe(false);
    expect(env.location.reload).not.toHaveBeenCalled();
  });
});
