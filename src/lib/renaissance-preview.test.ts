import { afterEach, describe, expect, it, vi } from "vitest";

describe("Renaissance : verrouillage de la prévisualisation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["beta2", true, "1", true],
    ["beta2", true, "0", false],
    ["beta2", true, "", false],
    ["beta2", false, "1", false],
    ["beta2", false, "0", false],
    ["production", false, "1", false],
    ["development", true, "1", false],
    ["test", true, "1", false],
  ] as const)("mode=%s DEV=%s preview=%s -> %s", async (mode, dev, preview, expected) => {
    vi.resetModules();
    vi.stubEnv("MODE", mode);
    vi.stubEnv("DEV", dev);
    vi.stubEnv("VITE_BETA2_PRIVATE_PREVIEW", preview);
    vi.stubEnv("VITE_BETA2_PUBLIC_RELEASE", "1");
    const { renaissancePreviewEnabled } = await import("./renaissance-preview");
    expect(renaissancePreviewEnabled).toBe(expected || (mode === "beta2" && !dev));
  });
});
