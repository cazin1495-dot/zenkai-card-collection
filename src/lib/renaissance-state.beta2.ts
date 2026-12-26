import { queryOptions } from "@tanstack/react-query";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

export const RENAISSANCE_RARITIES = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as const;
type Rarity = typeof RENAISSANCE_RARITIES[number];
export type RenaissanceState = {
  niveau: number;
  boosters_historiques: number;
  ventes_actives: number;
  encheres_engagees: number;
  echanges_en_cours: number;
  collection: { rarete: Rarity; total: number; possedees: number }[];
};

function invalid(): never { throw new Error("Réponse Renaissance invalide."); }
function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function count(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return invalid();
  return value;
}

// Transition: accept only the complete old or new rank-I contract.
// Never treat a preview as authorization.
export function parseRenaissanceState(value: unknown): RenaissanceState {
  const raw = object(value);
  if (raw['preview_only'] !== true || raw['execution_enabled'] !== false || raw['rang_actuel'] !== null || raw['boosters_cycle'] !== null || raw['rang_simule'] !== 1 || raw['niveau_requis'] !== 350 || raw['boosters_requis'] !== 2000) return invalid();
  const niveau = count(raw['niveau']);
  const boosters = count(raw['boosters_historiques']);
  if (niveau < 1 || niveau > 350 || raw['niveau_valide'] !== (niveau >= 350) || raw['seuil_historique_atteint'] !== (boosters >= 2000)) return invalid();
  if (!Array.isArray(raw['collection']) || raw['collection'].length !== RENAISSANCE_RARITIES.length) return invalid();
  const rows = raw['collection'].map(object);
  const contracts = [[25, 20, 15, 10, 5, 2], [60, 55, 50, 40, 20, 10]] as const;
  const thresholds = contracts.find(contract => RENAISSANCE_RARITIES.every((rarete, index) =>
    rows.some(row => row['rarete'] === rarete && row['objectif'] === contract[index])
  ));
  if (!thresholds) return invalid();
  const collection = RENAISSANCE_RARITIES.map((rarete, index) => {
    const matching = rows.filter(row => row['rarete'] === rarete);
    if (matching.length !== 1) return invalid();
    const row = matching[0]!;
    const total = count(row['total']);
    const possedees = count(row['possedees']);
    const objectif = thresholds[index]!;
    if (total > Math.floor(Number.MAX_SAFE_INTEGER / 100) || possedees > total) return invalid();
    const necessaires = Math.ceil(total * objectif / 100);
    if (row['objectif'] !== objectif || row['necessaires'] !== necessaires || row['manquantes'] !== Math.max(0, necessaires - possedees) || row['condition_validee'] !== (total > 0 && possedees >= necessaires)) return invalid();
    return { rarete, total, possedees };
  });
  return { niveau, boosters_historiques: boosters, ventes_actives: count(raw['ventes_actives']), encheres_engagees: count(raw['encheres_engagees']), echanges_en_cours: count(raw['echanges_en_cours']), collection };
}

export async function readRenaissanceState(userId: string): Promise<RenaissanceState> {
  const client = getBeta2Client();
  const before = await client.auth.getSession();
  if (before.error) throw before.error;
  if (!userId || before.data.session?.user.id !== userId) throw new Error("Session Beta2 invalide.");
  const { data, error } = await client.rpc("renaissance_state");
  if (error) throw error;
  const after = await client.auth.getSession();
  if (after.error) throw after.error;
  if (after.data.session?.user.id !== userId) throw new Error("Session Beta2 invalide.");
  return parseRenaissanceState(data);
}

export const renaissanceStateQuery = (userId: string) => queryOptions({
  queryKey: ["beta2-renaissance-state-v1", userId],
  queryFn: () => readRenaissanceState(userId),
  staleTime: 30_000,
  gcTime: 0,
  refetchOnWindowFocus: false,
  retry: false,
});
