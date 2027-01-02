import { queryOptions } from "@tanstack/react-query";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
const classic = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"];
const rarities = [...classic, "duo", "transcendance", "secrete"];
const eligible = ["classic", "duo", "exclusive", "awakened"];
const protectedCategories = ["event", "secret", "inactive", "outside_packs", "favorite"];
function invalid(): never { throw new Error("Devis Renaissance invalide."); }
function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return invalid();
  return v as Record<string, unknown>;
}
function count(v: unknown): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) return invalid();
  return v;
}
function add(a: number, b: number) { return count(a + b); }
export function parseRenaissanceQuote(value: unknown) {
  const r = object(value);
  if (r['preview_only'] !== true || r['execution_enabled'] !== false || r['xp'] !== 0 || r['bonus_vip'] !== 0 || r['copies_invalides'] !== 0) return invalid();
  const rank = r['rang_suivant'] === null ? null : count(r['rang_suivant']);
  if (rank !== null && (rank < 1 || rank > 5)) return invalid();
  const conditions = r['conditions_remplies'];
  if (typeof conditions !== "boolean" || (rank === null && conditions)) return invalid();
  if (!Array.isArray(r['groupes'])) return invalid();
  const seen = new Set<string>();
  let total=0, sacrifice=0, kept=0, locked=0, zen=0;
  const groupes = r['groupes'].map(value => {
    const g=object(value); const category=g['category']; const rarity=g['rarity'];
    if (typeof category !== "string" || typeof rarity !== "string" || !rarities.includes(rarity) || ![...eligible,...protectedCategories].includes(category)) return invalid();
    if ((category === "classic" || category === "outside_packs" || category === "awakened") && !classic.includes(rarity)) return invalid();
    if (category === "duo" && rarity !== "duo" || category === "secret" && rarity !== "secrete" || rarity === "secrete" && !["secret","event"].includes(category)) return invalid();
    const key=category+":"+rarity; if (seen.has(key)) return invalid(); seen.add(key);
    const copies=count(g['copies']), locked_copies=count(g['locked_copies']), amount=count(g['zen']);
    const payable=eligible.includes(category);
    if (!copies || locked_copies>copies || g['invalid_prices']!==0 || (payable ? amount<copies : amount!==0)) return invalid();
    total=add(total,copies); locked=add(locked,locked_copies); zen=add(zen,amount);
    if (payable) sacrifice=add(sacrifice,copies); else kept=add(kept,copies);
    return {category,rarity,copies,locked_copies,zen:amount};
  });
  const credited=count(r['zen_creditable']), deferred=count(r['zen_differe']);
  if (r['copies_total']!==total || r['copies_sacrifiables']!==sacrifice || r['copies_protegees']!==kept || r['copies_verrouillees']!==locked || r['zen_total']!==zen || add(credited,deferred)!==zen || (locked>0 && conditions)) return invalid();
  return {rang_suivant:rank,conditions_remplies:conditions,groupes,copies_total:total,copies_sacrifiables:sacrifice,copies_protegees:kept,copies_verrouillees:locked,zen_total:zen,zen_creditable:credited,zen_differe:deferred};
}
export async function readRenaissanceQuote(userId: string) {
  const client=getBeta2Client();
  const before=await client.auth.getSession();
  if (before.error) throw before.error;
  if (!userId || before.data.session?.user.id!==userId) throw new Error("Session Beta2 invalide.");
  const {data,error}=await client.rpc("renaissance_quote_v4");
  if (error) throw error;
  const after=await client.auth.getSession();
  if (after.error) throw after.error;
  if (after.data.session?.user.id!==userId) throw new Error("Session Beta2 invalide.");
  return parseRenaissanceQuote(data);
}
export const renaissanceQuoteQuery=(userId:string)=>queryOptions({queryKey:["beta2-renaissance-quote-v4",userId],queryFn:()=>readRenaissanceQuote(userId),staleTime:30_000,gcTime:0,retry:false,refetchOnWindowFocus:false,refetchInterval:false});
