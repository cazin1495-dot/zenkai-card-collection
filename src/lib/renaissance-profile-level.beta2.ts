import { queryOptions } from "@tanstack/react-query";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

export type RenaissanceProfileLevel = { level: number; effective_level: number };

function validLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= 350;
}

export function parseRenaissanceProfileLevel(value: unknown): RenaissanceProfileLevel {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Niveau d'apparence indisponible.");
  }
  const raw = value as Record<string, unknown>;
  const level = raw["level"];
  const effective = raw["effective_level"];
  if (Object.keys(raw).length !== 2 || !validLevel(level) || !validLevel(effective)
      || (effective !== level && effective !== 350)) {
    throw new Error("Niveau d'apparence indisponible.");
  }
  return { level, effective_level: effective };
}

// Le niveau 350 est un droit permanent pour l'apparence. Pour un joueur
// sans ce droit, la progression reelle la plus recente reste la reference.
export function resolveRenaissanceAppearanceLevel(
  actual: number | null,
  entitlement: RenaissanceProfileLevel | undefined,
): number | null {
  if (!validLevel(actual) || !entitlement) return null;
  return entitlement.effective_level === 350 ? 350 : actual;
}

export async function readRenaissanceProfileLevel(userId: string): Promise<RenaissanceProfileLevel> {
  const client = getBeta2Client();
  const before = await client.auth.getSession();
  if (before.error) throw before.error;
  if (!userId || before.data.session?.user.id !== userId) throw new Error("Session Beta2 indisponible.");
  const { data, error } = await client.rpc("renaissance_profile_level_v5");
  if (error) throw error;
  const after = await client.auth.getSession();
  if (after.error) throw after.error;
  if (after.data.session?.user.id !== userId) throw new Error("Session Beta2 indisponible.");
  return parseRenaissanceProfileLevel(data);
}

export const renaissanceProfileLevelQuery = (userId: string) => queryOptions({
  queryKey: ["beta2-renaissance-profile-level-v5", userId],
  queryFn: () => readRenaissanceProfileLevel(userId),
  staleTime: 30_000,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  refetchInterval: false,
});
