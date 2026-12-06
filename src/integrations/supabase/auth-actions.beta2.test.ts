import { beforeEach, describe, expect, it, vi } from "vitest";

const { oauth, reset, update } = vi.hoisted(() => ({
  oauth: vi.fn(),
  reset: vi.fn(),
  update: vi.fn(),
}));

vi.mock("./client.beta2", () => ({
  getBeta2Client: () => ({
    auth: {
      signInWithOAuth: oauth,
      resetPasswordForEmail: reset,
      updateUser: update,
    },
  }),
}));

import {
  signInBeta2OAuth,
  requestBeta2PasswordReset,
  updateBeta2Password,
} from "./auth-actions.beta2";

describe("Authentification sociale et recuperation Beta2", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["google", "discord"] as const)(
    "utilise le fournisseur %s",
    async (provider) => {
      await signInBeta2OAuth(provider);

      expect(oauth).toHaveBeenCalledWith({
        provider,
        options: {
          redirectTo: window.location.origin + "/auth",
          ...(provider === "discord"
            ? { queryParams: { prompt: "consent" } }
            : {}),
        },
      });
    }
  );

  it("envoie la demande de recuperation", async () => {
    await requestBeta2PasswordReset("test@example.invalid");

    expect(reset).toHaveBeenCalledWith(
      "test@example.invalid",
      { redirectTo: window.location.origin + "/auth" }
    );
  });

  it("modifie le mot de passe via Beta2", async () => {
    await updateBeta2Password("ExamplePassword123!");

    expect(update).toHaveBeenCalledWith({
      password: "ExamplePassword123!",
    });
  });
});
