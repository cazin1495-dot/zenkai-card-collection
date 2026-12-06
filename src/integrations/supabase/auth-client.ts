import { supabase } from "./client";
import { getBeta2Client } from "./client.beta2";

export function getZenkaiAuth() {
  if (import.meta.env.MODE === "beta2") {
    return getBeta2Client().auth;
  }

  return supabase.auth;
}
