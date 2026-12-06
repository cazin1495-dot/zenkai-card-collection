import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types.beta2";

const PROJECT_URL =
  "https://bhrmgwfwvnlhzztyihbl.supabase.co";

export const BETA2_AUTH_STORAGE_KEY =
  "zenkai-beta2-auth-bhrmgwfwvnlhzztyihbl";

function createBeta2Client() {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

  if (url !== PROJECT_URL) {
    throw new Error("Projet Supabase Beta2 incorrect.");
  }

  if (!key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error("Cle publique Beta2 invalide.");
  }

  return createClient<Database>(url, key, {
    auth: {
      storageKey: BETA2_AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
    global: {
      fetch: (input, init) => {
        const target = new URL(
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        );

        if (target.origin !== PROJECT_URL) {
          throw new Error("Destination Supabase interdite.");
        }

        const headers = new Headers(
          input instanceof Request ? input.headers : undefined
        );

        new Headers(init?.headers).forEach(
          (value, name) => headers.set(name, value)
        );

        if (headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }

        headers.set("apikey", key);

        return fetch(input, {
          ...init,
          headers,
          redirect: "error",
        });
      },
    },
  });
}

let client: ReturnType<typeof createBeta2Client> | undefined;

export function getBeta2Client() {
  if (import.meta.env.MODE !== "beta2") {
    throw new Error("Mode Beta2 non actif.");
  }

  if (typeof window === "undefined") {
    throw new Error("Client Beta2 reserve au navigateur.");
  }

  return client ??= createBeta2Client();
}
