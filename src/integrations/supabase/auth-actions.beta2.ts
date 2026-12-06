import { getBeta2Client } from "./client.beta2";

export function signInBeta2OAuth(provider: "google" | "discord") {
  return getBeta2Client().auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: window.location.origin + "/auth",
      ...(provider === "discord"
        ? { queryParams: { prompt: "consent" } }
        : {}),
    },
  });
}

export function requestBeta2PasswordReset(email: string) {
  return getBeta2Client().auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + "/auth",
  });
}

export function updateBeta2Password(password: string) {
  return getBeta2Client().auth.updateUser({ password });
}
