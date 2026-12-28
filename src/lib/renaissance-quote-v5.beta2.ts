import { queryOptions } from "@tanstack/react-query";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { parseRenaissanceQuote } from "./renaissance-quote.beta2";

const rewards = [50000, 100000, 150000, 250000, 500000] as const;
function invalid(): never { throw new Error("Devis Renaissance V5 invalide."); }

function safeCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return invalid();
  return value;
}

export function parseRenaissanceQuoteV5(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const raw = value as Record<string, unknown>;
  const execution_enabled = raw["execution_enabled"];
  if (typeof execution_enabled !== "boolean") return invalid();
  const base = parseRenaissanceQuote({ ...raw, execution_enabled: false });
  const rang_actuel = safeCount(raw["rang_actuel"]);
  if (rang_actuel > 5 || base.rang_suivant !== (rang_actuel === 5 ? null : rang_actuel + 1)) return invalid();

  const zen_prestige = safeCount(raw["zen_prestige"]);
  const bonus_boosters = safeCount(raw["bonus_boosters"]);
  if (zen_prestige !== (rang_actuel === 5 ? 0 : rewards[rang_actuel])
      || bonus_boosters !== (rang_actuel === 5 ? 0 : (rang_actuel + 1) * 10)) return invalid();

  const zen_total_v5 = safeCount(raw["zen_total_v5"]);
  const zen_creditable_v5 = safeCount(raw["zen_creditable_v5"]);
  const zen_differe_v5 = safeCount(raw["zen_differe_v5"]);
  if (safeCount(base.zen_total + zen_prestige) !== zen_total_v5
      || safeCount(zen_creditable_v5 + zen_differe_v5) !== zen_total_v5
      || zen_creditable_v5 < base.zen_creditable
      || zen_creditable_v5 - base.zen_creditable > zen_prestige
      || (base.zen_differe > 0 && zen_creditable_v5 !== base.zen_creditable)
      || zen_differe_v5 < base.zen_differe) return invalid();

  const token = raw["quote_token"];
  if (base.conditions_remplies
      ? typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)
      : token !== null) return invalid();

  return { ...base, execution_enabled, quote_token: typeof token === "string" ? token : null, rang_actuel, zen_prestige, bonus_boosters, zen_total_v5, zen_creditable_v5, zen_differe_v5 };
}

export async function readRenaissanceQuoteV5(userId: string) {
  const client = getBeta2Client();
  const before = await client.auth.getSession();
  if (before.error) throw before.error;
  if (!userId || before.data.session?.user.id !== userId) throw new Error("Session Beta2 invalide.");
  const { data, error } = await client.rpc("renaissance_quote_v5");
  if (error) throw error;
  const after = await client.auth.getSession();
  if (after.error) throw after.error;
  if (after.data.session?.user.id !== userId) throw new Error("Session Beta2 invalide.");
  return parseRenaissanceQuoteV5(data);
}

export const renaissanceQuoteV5Query = (userId: string) => queryOptions({
  queryKey: ["beta2-renaissance-quote-v5", userId],
  queryFn: () => readRenaissanceQuoteV5(userId),
  staleTime: 30_000,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  refetchInterval: false,
});

export async function executeRenaissanceV5(userId: string, requestId: string, rank: number, token: string) {
  const client = getBeta2Client();
  const before = await client.auth.getSession();
  if (before.error) throw before.error;
  if (!userId || before.data.session?.user.id !== userId) return invalid();
  if (!Number.isInteger(rank) || rank < 1 || rank > 5 || !/^[0-9a-f]{64}$/.test(token)) return invalid();
  const { data, error } = await client.rpc("renaissance_execute_v5", { _request_id: requestId, _rang: rank, _quote_token: token });
  if (error) throw error;
  const after = await client.auth.getSession();
  if (after.error) throw after.error;
  if (after.data.session?.user.id !== userId) return invalid();
  return data;
}
