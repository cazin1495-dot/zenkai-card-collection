import { queryOptions } from "@tanstack/react-query";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

export const RENAISSANCE_RARITIES = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as const;
type Rarity = typeof RENAISSANCE_RARITIES[number];
export type RenaissanceState = {
  rang_actuel: number;
  rang_suivant: number | null;
  boosters_cycle: number;
  boosters_requis: number | null;
  conditions_remplies: boolean;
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

// Migration 196: validate the entire next-rank contract, never authorize execution.
const THRESHOLDS = [[25,20,15,10,5,2], [30,25,20,15,8,4], [40,35,25,20,12,6], [50,45,35,30,18,10], [60,55,45,40,25,15]] as const;
const BOOSTERS = [2000,3000,4000,5000,7500] as const;
export function parseRenaissanceState(value: unknown): RenaissanceState {
  const raw = object(value);
  if (raw['preview_only'] !== true || raw['execution_enabled'] !== false) return invalid();
  const rang = count(raw['rang_actuel']);
  if (rang > 5) return invalid();
  const suivant = rang < 5 ? rang + 1 : null;
  const requis = suivant === null ? null : BOOSTERS[rang]!;
  if (raw['rang_suivant'] !== suivant || raw['rang_simule'] !== suivant || raw['rang_maximum_atteint'] !== (rang === 5) || raw['boosters_requis'] !== requis || raw['niveau_requis'] !== (suivant === null ? null : 350)) return invalid();
  const niveau = count(raw['niveau']);
  const boosters = count(raw['boosters_historiques']);
  const cycle = count(raw['boosters_cycle']);
  if (niveau < 1 || niveau > 350 || cycle > boosters || (rang === 0 && cycle !== boosters)) return invalid();
  const niveauOk = suivant !== null && niveau >= 350;
  const boostersOk = requis !== null && cycle >= requis;
  const ventes = count(raw['ventes_actives']);
  const encheres = count(raw['encheres_engagees']);
  const echanges = count(raw['echanges_en_cours']);
  const transactionsOk = ventes === 0 && encheres === 0 && echanges === 0;
  if (raw['niveau_valide'] !== niveauOk || raw['boosters_valides'] !== boostersOk || raw['transactions_valides'] !== transactionsOk) return invalid();
  if (!Array.isArray(raw['collection']) || raw['collection'].length !== RENAISSANCE_RARITIES.length) return invalid();
  const rows = raw['collection'].map(object);
  const collection = RENAISSANCE_RARITIES.map((rarete, index) => {
    const matching = rows.filter(row => row['rarete'] === rarete);
    if (matching.length !== 1) return invalid();
    const row = matching[0]!;
    const total = count(row['total']);
    const possedees = count(row['possedees']);
    if (total > Math.floor(Number.MAX_SAFE_INTEGER / 100) || possedees > total) return invalid();
    const objectif = suivant === null ? null : THRESHOLDS[rang]![index]!;
    const necessaires = objectif === null ? null : Math.ceil(total * objectif / 100);
    const manquantes = necessaires === null ? null : Math.max(0, necessaires - possedees);
    const valide = necessaires !== null && total > 0 && possedees >= necessaires;
    if (row['objectif'] !== objectif || row['necessaires'] !== necessaires || row['manquantes'] !== manquantes || row['condition_validee'] !== valide) return invalid();
    return { rarete, total, possedees };
  });
  const collectionOk = suivant !== null && collection.every((row, index) => row.total > 0 && row.possedees >= Math.ceil(row.total * THRESHOLDS[rang]![index]! / 100));
  const conditions = niveauOk && boostersOk && transactionsOk && collectionOk;
  if (raw['collection_validee'] !== collectionOk || raw['conditions_remplies'] !== conditions) return invalid();
  return { rang_actuel: rang, rang_suivant: suivant, boosters_cycle: cycle, boosters_requis: requis, conditions_remplies: conditions, niveau, boosters_historiques: boosters, ventes_actives: ventes, encheres_engagees: encheres, echanges_en_cours: echanges, collection };
}

export async function readRenaissanceState(userId: string): Promise<RenaissanceState> {
  const client = getBeta2Client();
  const before = await client.auth.getSession();
  if (before.error) throw before.error;
  if (!userId || before.data.session?.user.id !== userId) throw new Error("Session Beta2 invalide.");
  const { data, error } = await client.rpc("renaissance_state_v3");
  if (error) throw error;
  const after = await client.auth.getSession();
  if (after.error) throw after.error;
  if (after.data.session?.user.id !== userId) throw new Error("Session Beta2 invalide.");
  return parseRenaissanceState(data);
}

export const renaissanceStateQuery = (userId: string) => queryOptions({
  queryKey: ["beta2-renaissance-state-v3", userId],
  queryFn: () => readRenaissanceState(userId),
  staleTime: 30_000,
  gcTime: 0,
  refetchOnWindowFocus: false,
  retry: false,
});
