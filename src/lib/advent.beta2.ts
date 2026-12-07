import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

const date = z.string().refine(value => Number.isFinite(Date.parse(value)));
const day = z.number().int().min(1).max(25);
const quantity = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const ADVENT_PACK_LABELS: Record<string, string> = {
  rare: "Booster Rare", epique: "Booster Épique", legendaire: "Booster Légendaire",
  divin_1: "Booster Divin I", divin_2: "Booster Divin II", divin_3: "Booster Divin III",
  divin_ultime: "Booster Divin Ultime", sceau_mythique: "Sceau Mythique",
  sceau_transcendance: "Sceau Transcendance", sceau_duo: "Sceau Duo",
};
const cosmetic = z.object({ category: z.enum(["frame", "banner", "title"]), id: z.string().min(1), label: z.string().min(1) });
const reward = z.object({
  zen: quantity, bonus_boosters: quantity,
  reward_packs: z.record(z.string(), quantity).refine(packs => Object.keys(packs).every(key => Object.prototype.hasOwnProperty.call(ADVENT_PACK_LABELS, key))),
  cosmetics: z.array(cosmetic),
});
const receipt = z.object({ day, claimed_at: date, reward });
const stateSchema = z.object({
  server_time: date, enabled_at: date.nullable(), active: z.boolean(),
  available_through: z.number().int().min(0).max(25), closes_at: date,
  next_unlock_at: date.nullable(), claims: z.array(receipt).max(25), cosmetics: z.array(cosmetic).max(7),
}).refine(state => new Set(state.claims.map(item => item.day)).size === state.claims.length
  && state.active === (state.available_through > 0) && (!state.active || state.enabled_at !== null));
const claimSchema = receipt.extend({ already_claimed: z.boolean() });
export type AdventState = z.infer<typeof stateSchema>;
export type AdventReceipt = z.infer<typeof receipt>;
export type AdventCosmetic = z.infer<typeof cosmetic>;
export function parseAdventState(data: unknown): AdventState { return stateSchema.parse(data); }
export function parseAdventClaim(data: unknown, expectedDay: number) {
  const result = claimSchema.parse(data);
  if (result.day !== expectedDay) throw new Error("Reçu de Noël incohérent.");
  return result;
}
export function adventClosed(state: AdventState) {
  return Date.parse(state.server_time) >= Date.parse(state.closes_at);
}
export function adventAvailableCount(state: AdventState) {
  return state.active ? state.available_through - state.claims.filter(c => c.day <= state.available_through).length : 0;
}
export const adventStateQuery = (userId: string) => queryOptions({
  queryKey: ["beta2-advent-2026", userId] as const,
  queryFn: async () => {
    const { data, error } = await getBeta2Client().rpc("advent_2026_state");
    if (error) throw error;
    return parseAdventState(data);
  },
  enabled: !!userId, staleTime: 2_000,
  refetchInterval: query => query.state.data && adventClosed(query.state.data) ? false : 10_000,
});
export async function claimAdvent(dayNumber: number) {
  day.parse(dayNumber);
  const { data, error } = await getBeta2Client().rpc("claim_advent_2026", { _day: dayNumber });
  if (error) throw error;
  return parseAdventClaim(data, dayNumber);
}
