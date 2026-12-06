import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { betaEnded, hasBetaAccess } from "./beta";

export async function signInWithGoogle() {
  if (import.meta.env.MODE === "beta2") {
    throw new Error("Connexion Google Beta2 non configuree.");
  }
  try {
    const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (!res?.error) return res;
  } catch {}
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin },
  });
}

const LOCAL_GUEST_KEY = "zenkai:local-guest";

export function isDevelopmentAccess() {
  if (import.meta.env.DEV) return true;
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]"
    || host.endsWith(".app.github.dev")
    || (host.startsWith("id-preview--") && host.endsWith(".lovable.app"));
}

export function canUseLocalGuestMode() {
  if (import.meta.env.MODE === "beta2") return false;
  if (isDevelopmentAccess()) return true;
  return typeof window !== "undefined" && !betaEnded() && hasBetaAccess();
}

export function connexionDeveloppeur() {
  if (import.meta.env.MODE === "beta2") return;
  if (typeof window === "undefined" || !isDevelopmentAccess()) return;
  try { setLocalGuestMode(true); } catch { return; }
  window.location.href = "/";
}

export function isLocalGuestMode() {
  return (
    canUseLocalGuestMode() &&
    typeof window !== "undefined" &&
    window.localStorage.getItem(LOCAL_GUEST_KEY) === "true"
  );
}

export function setLocalGuestMode(enabled: boolean) {
  if (import.meta.env.MODE === "beta2") return;
  if (typeof window === "undefined") return;
  if (enabled && canUseLocalGuestMode()) window.localStorage.setItem(LOCAL_GUEST_KEY, "true");
  else window.localStorage.removeItem(LOCAL_GUEST_KEY);
}

export function isOAuthCallbackPath(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/auth/callback" || path === "/oauth/callback" || path === "/~oauth";
}
