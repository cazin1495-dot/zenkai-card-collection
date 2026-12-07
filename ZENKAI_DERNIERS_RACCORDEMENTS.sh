#!/usr/bin/env bash
(
set -euo pipefail
umask 077
: "${ZENKAI_BETA2_DB_PASSWORD:?Connexion Supabase Beta2 manquante}"
[ -f src/components/Beta2Preview.tsx ] && [ -x node_modules/.bin/vitest ] && [ -x node_modules/.bin/tsc ]
[ ! -e docs/sql/beta2/033_profile_extras.sql ] || { echo 'Migration 033 deja presente. Ne pas relancer ce lot.'; exit 1; }
TEST=src/lib/__zenkai_final_contract.test.ts
[ ! -e "$TEST" ] || { echo 'Fichier de test deja present.'; exit 1; }
export ZENKAI_WORK=$(mktemp -d "$HOME/zenkai-derniers-XXXXXXXX")
cleanup(){
 local rc=$?
 rm -f "$TEST"
 if [ "$rc" -ne 0 ]; then
  echo "ECHEC - Aucune publication. Journaux : $ZENKAI_WORK"
  if [ ! -e "$ZENKAI_WORK/migration-committed" ] && [ -e "$ZENKAI_WORK/changed-files.txt" ]; then
   python3 -B - <<'ROLLBACK'
from pathlib import Path
import os,shutil,json,hashlib
w=Path(os.environ['ZENKAI_WORK'])
if (w/'after-hashes.json').exists():
 hashes=json.loads((w/'after-hashes.json').read_text())
 for name,digest in hashes.items():
  p=Path(name);old=w/'before'/name
  if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest()!=digest:
   print('Fichier modifie depuis le lot, conserve :',name);continue
  if old.exists():shutil.copy2(old,p)
  else:p.unlink()
 print('Corrections de ce lot annulees; version publique conservee.')
ROLLBACK
  fi
 fi
}
trap cleanup EXIT
echo '===== 1/5 - SAUVEGARDE ET RACCORDEMENTS ====='
python3 -B - <<'PY'
from pathlib import Path
import re, os, shutil, sys
root=Path(os.environ.get('ZENKAI_ROOT','.'))
changes={}
def get(f):
 p=root/f
 return changes[p] if p in changes else p.read_text()
def edit(f,old,new,n=1):
 p=root/f;s=get(f);assert s.count(old)==n,(f,old[:150],s.count(old));changes[p]=s.replace(old,new)
def add(f,s):
 p=root/f;assert not p.exists(),f;changes[p]=s.strip()+'\n'
# Shared authenticated economic requests. Retain the same UUID after an uncertain network response.
add('src/lib/shop.beta2.ts', '''import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
const amount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const price = amount.min(1);
export const boosterShopSchema = z.object({enabled:z.boolean(),unit_price:price,quantities:z.array(z.union([z.literal(1),z.literal(5),z.literal(10)])),stock_type:z.literal("bonus")});
export const eventShopSchema = z.object({event:z.literal("noel-2026"),enabled:z.boolean(),open:z.boolean(),opens_at:z.string().nullable(),closes_at:z.string().nullable(),server_time:z.string(),coins:amount,offers:z.array(z.object({card_id:z.string(),name:z.string(),rarity:z.literal("mythique"),price_zen:price,on_sale:z.boolean(),available:z.boolean(),owned:z.boolean(),already_purchased:z.boolean(),affordable:z.boolean()}))});
const orderSchema = z.discriminatedUnion("kind",[
 z.object({kind:z.literal("boosters"),count:z.union([z.literal(1),z.literal(5),z.literal(10)]),total:price,requestId:z.string().uuid()}),
 z.object({kind:z.literal("christmas"),cardId:z.string().startsWith("noel-"),total:price,requestId:z.string().uuid()}),
]);
export type ShopOrder = z.infer<typeof orderSchema>;
const key = (userId:string) => `zenkai:beta2:pending-shop:${userId}`;
export function pendingShopOrder(userId:string) {
 const raw = localStorage.getItem(key(userId));
 return raw ? orderSchema.parse(JSON.parse(raw)) : null;
}
export async function shopClient(userId:string) {
 const client=getBeta2Client();
 const result=await client.auth.getSession();
 if(result.error || result.data.session?.user.id!==userId) throw new Error("Session indisponible.");
 return client;
}
export async function readBoosterShop(userId:string) {
 const {data,error}=await (await shopClient(userId)).rpc("booster_shop_state");
 if(error) throw error;
 return boosterShopSchema.parse(data);
}
export async function readEventShop(userId:string) {
 const {data,error}=await (await shopClient(userId)).rpc("event_shop_state");
 if(error) throw error;
 return eventShopSchema.parse(data);
}
const running = new Set<string>();
export async function buyShopOrder(userId:string,order:ShopOrder) {
 if(running.has(userId)) throw new Error("Achat en cours.");
 const checked=orderSchema.parse(order);
 running.add(userId);
 try {
  const client=await shopClient(userId);
  const saved=pendingShopOrder(userId);
  if(saved && JSON.stringify(saved)!==JSON.stringify(checked)) throw new Error("Confirme d'abord ton achat en attente.");
  localStorage.setItem(key(userId),JSON.stringify(checked));
  const result=checked.kind==="boosters" ? await client.rpc("buy_boosters",{_count:checked.count,_expected_total:checked.total,_request_id:checked.requestId}) : await client.rpc("event_shop_buy_card",{_card_id:checked.cardId,_expected_price:checked.total,_request_id:checked.requestId});
  if(result.error){
   if(["P0001","22023"].includes(result.error.code)) localStorage.removeItem(key(userId));
   throw result.error;
  }
  const receipt=z.object({request_id:z.string().uuid(),zen_cost:amount,coins:amount}).passthrough().parse(result.data);
  if(receipt.request_id!==checked.requestId || receipt.zen_cost!==checked.total || (checked.kind==="boosters" ? receipt["purchased"]!==checked.count : receipt["card_id"]!==checked.cardId)) throw new Error("Reçu serveur incohérent.");
  localStorage.removeItem(key(userId));
  return receipt;
 } finally { running.delete(userId); }
}''')
# Preserve legacy boutique routing and historical Christmas card grid. Server offers determine availability/price.
add('src/components/Beta2Shop.tsx','''import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShoppingBag, Coins, Gift, Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ZoomableCard } from "@/components/CardZoom";
import { useAuth } from "@/hooks/use-auth";
import { cardsQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import { readBoosterShop, readEventShop, pendingShopOrder, buyShopOrder, type ShopOrder } from "@/lib/shop.beta2";
import { BoosterArtwork } from "@/components/BoosterArtwork";
import { PACK_ARTWORK_BY_PACK } from "@/lib/cards";
export function Beta2Shop(){
 const {session}=useAuth();
 const userId=session?.user.id ?? "";
 return userId ? <Shop key={userId} userId={userId}/> : <p className="p-8 text-center">Connexion requise.</p>;
}
function Shop({userId}:{userId:string}){
 const qc=useQueryClient();
 const game=useQuery(gameQuery(userId));
 const catalog=useQuery(cardsQuery);
 const shop=useQuery({queryKey:["beta2-booster-shop",userId],queryFn:()=>readBoosterShop(userId),refetchInterval:15000});
 const event=useQuery({queryKey:["beta2-event-shop",userId],queryFn:()=>readEventShop(userId),refetchInterval:15000});
 const [count,setCount]=useState<1|5|10>(1);
 const [pending,setPending]=useState<ShopOrder|null>(null);
 const [storageError,setStorageError]=useState(false);
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 function refreshPending(){try{setPending(pendingShopOrder(userId));setStorageError(false);}catch{setStorageError(true);}}
 useEffect(()=>{refreshPending();},[userId]);
 async function buy(order:ShopOrder){
  if(lock.current || storageError)return;
  lock.current=true;setBusy(true);
  try{await buyShopOrder(userId,order);toast.success(order.kind==="boosters"?"Boosters bonus ajoutés à ton compte !":"Carte ajoutée à ta collection !");}
  catch{toast.error("Achat non confirmé. Vérifie ton solde ou confirme la demande en attente.");}
  finally{refreshPending();try{await Promise.all(["game","profile","collection","beta2-booster-shop","beta2-event-shop","beta2-albums","beta2-secrets","beta2-missions","beta2-recycle-quote"].map(key=>qc.invalidateQueries({queryKey:[key,userId]})));}finally{lock.current=false;setBusy(false);}}
 }
 const total=shop.data ? shop.data.unit_price*count : 0;
 const unavailable=busy||!!pending||storageError||game.isError||!game.data;
 const byId=new Map((catalog.data??[]).map(card=>[card.id,card]));
 return <div className="game-page mx-auto max-w-6xl px-4 py-8 sm:px-6">
  <p className="game-eyebrow"><ShoppingBag className="size-4"/> BOUTIQUE ZENKAI</p><h1 className="mt-3 text-3xl font-black sm:text-4xl">Boutique</h1>
  <p className="mt-5 flex items-center gap-2 text-sm text-rarity-legendaire"><Coins className="size-4"/>{game.isError?"Solde indisponible":`${game.data?.coins.toLocaleString("fr-FR")??"…"} Zen`}</p>
  {storageError && <p role="alert">Stockage des demandes indisponible. Aucun achat possible.</p>}
  {pending && <Button className="mt-4" disabled={busy||storageError} onClick={()=>void buy(pending)}>Confirmer l'achat en attente (sans double débit)</Button>}
  <section className="mt-7 flex flex-col items-center border-y border-border py-7">
   <BoosterArtwork src={PACK_ARTWORK_BY_PACK.shonen} alt="Booster ZENKAI" className="w-44 mix-blend-lighten"/>
   <h2 className="mt-4 font-display text-lg font-semibold">Boosters bonus</h2>
   <p className="mt-2 text-xs text-muted-foreground">Stock bonus séparé du stock gratuit · {shop.data?.unit_price??"…"} Zen par booster</p>
   {shop.isError||game.isError?<Button variant="link" onClick={()=>{void shop.refetch();void game.refetch();}}>Réessayer</Button>:shop.data?.enabled===false?<p className="mt-3">Boutique temporairement fermée.</p>:null}
   <div role="radiogroup" aria-label="Quantité de boosters" className="mt-5 flex gap-2">{([1,5,10] as const).map(n=><Button key={n} role="radio" aria-checked={count===n} variant={count===n?"hero":"glass"} disabled={busy||!shop.data?.quantities.includes(n)} onClick={()=>setCount(n)}>×{n}</Button>)}</div>
   <Button variant="transcend" className="mt-5" disabled={unavailable||shop.isError||!shop.data?.enabled||!shop.data.quantities.includes(count)||(game.data?.coins??0)<total} onClick={()=>{if(window.confirm(`Acheter ${count} booster(s) bonus pour ${total} Zen ?`))void buy({kind:"boosters",count,total,requestId:crypto.randomUUID()});}}><Coins className="size-4"/>{busy?"Achat en cours…":`Acheter · ${total} Zen`}</Button>
   <p className="mt-3 text-xs text-muted-foreground">{game.data?.bonus_boosters??"…"} boosters bonus disponibles</p>
   <Button variant="glass" className="mt-5" asChild><Link to="/"><Package className="size-4"/> Ouvrir mes boosters</Link></Button>
  </section>
  <section className="mt-8 rounded-3xl border border-amber-400/40 bg-gradient-to-br from-emerald-950 via-slate-950 to-red-950 p-4 sm:p-8">
   <Gift className="mx-auto size-12 text-amber-300"/><h2 className="mt-3 text-center font-display text-3xl font-black text-amber-200">Noël Zenkai 2026</h2>
   <p className="mt-3 text-center text-sm text-muted-foreground">Cartes exclusives · dates et disponibilité fixées par le serveur</p>
   {event.isError||catalog.isError?<Button variant="link" onClick={()=>{void event.refetch();void catalog.refetch();}}>Réessayer le chargement</Button>:!event.data?<p className="mt-3 text-center">Chargement…</p>:!event.data.open?<p className="mt-3 text-center text-amber-200">Événement fermé · ouverture prévue : {event.data.opens_at ? new Date(event.data.opens_at).toLocaleString("fr-FR") : "date à annoncer"}</p>:null}
   <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{event.data?.offers.map(offer=>{const card=byId.get(offer.card_id);return <article key={offer.card_id} className="flex min-w-0 flex-col rounded-2xl border border-amber-400/30 bg-gradient-to-b from-emerald-950/70 to-black/60 p-2 sm:p-4">
    <p className="mb-2 text-center text-[10px] font-bold text-amber-300">EXCLUSIVITÉ NOËL 2026</p>{card?<ZoomableCard card={card}/>:<p>Carte en cours de chargement</p>}
    <h3 className="mt-3 text-center text-sm font-bold">{offer.name}</h3><p className="my-3 text-center font-bold text-amber-300">{offer.price_zen.toLocaleString("fr-FR")} Zen</p>
    <Button className="mt-auto h-auto min-h-11 w-full whitespace-normal bg-emerald-700 text-white" disabled={unavailable||event.isError||catalog.isError||!card||offer.owned||offer.already_purchased||!offer.available||!offer.affordable} onClick={()=>{if(window.confirm(`Acheter ${offer.name} pour ${offer.price_zen} Zen ?`))void buy({kind:"christmas",cardId:offer.card_id,total:offer.price_zen,requestId:crypto.randomUUID()});}}>{offer.owned||offer.already_purchased?"Déjà possédée ou achetée":!offer.available?"Prochainement":!offer.affordable?"Zen insuffisants":"Acheter"}</Button>
   </article>;})}</div>
  </section><div className="mt-8 flex justify-center"><Button variant="glass" asChild><Link to="/collection">Ma collection</Link></Button></div>
 </div>;
}''')
edit('src/routes/boutique.tsx','import { ShopComingSoon }','import { Beta2Shop } from "@/components/Beta2Shop";\nimport { ShopComingSoon }')
edit('src/routes/boutique.tsx','component: isChristmasShopEnabled() ? ChristmasShopPage : ShopComingSoon','component: import.meta.env.MODE === "beta2" ? Beta2Shop : isChristmasShopEnabled() ? ChristmasShopPage : ShopComingSoon')
edit('src/components/Beta2Preview.tsx','''        {!import.meta.env.DEV && pathname === "/boutique" ? (
          <div className="space-y-4 p-8 text-center">
            <h2 className="text-xl font-bold">Fonctionnalité en maintenance</h2>
            <Button asChild><Link to="/">Retour aux boosters</Link></Button>
          </div>
        ) : children}''','        {children}')
# Mythic seal uses original receipt registry, same persisted pending opening, no client draw.
f='src/lib/opening.beta2.ts'
edit(f,'  reward: string | null;','  reward: string | null;\n  useBonus?: boolean;')
edit(f,'''    result["pack"] !== request.pack ||
    result["opened"] !== request.count ||
    !Array.isArray(result["cards"]) ||
    result["cards"].length !== request.count * 5''','''    (request.reward === "sceau_mythique"
      ? result["consumed_reward"] !== "sceau_mythique" || result["zen_cost"] !== 0 || result["stock_used"] !== 0 || result["bonus_used"] !== 0
      : result["pack"] !== request.pack || result["opened"] !== request.count) ||
    !Array.isArray(result["cards"]) ||
    result["cards"].length !== (request.reward === "sceau_mythique" ? 1 : request.count * 5)''')
edit(f,'    if (!card) {','    if (!card || (request.reward === "sceau_mythique" && (card.rarity !== "mythique" || row["custom_transcendance"]))) {')
edit(f,'''  cards: readonly Card[],
) {
  if (running''','''  cards: readonly Card[],
  useBonus = false,
) {
  if (running''')
edit(f,'''  if (![1, 5, 10].includes(count) || !cards.length)''','''  if (![1, 5, 10].includes(count) || !cards.length || (reward === "sceau_mythique" && count !== 1) || (useBonus && (reward || pack === "zenkai" || pack === "duo")))''')
edit(f,'''          reward,
        };''','''          reward,
          useBonus,
        };''')
edit(f,'''      request.reward !== reward
''','''      request.reward !== reward || !!request.useBonus !== useBonus
''')
edit(f,'''      result = await openBeta2Boosters({''','''      if (reward === "sceau_mythique") {
        const response = await getBeta2Client().rpc("redeem_mythic_seal", {_request_id: request.requestId});
        if (response.error) throw response.error;
        result = response.data;
      } else result = await openBeta2Boosters({''')
edit(f,'        _use_bonus: false,','        _use_bonus: useBonus,')
edit(f,'if (!saved && (code === "P0001" || code === "22023"))','if (code === "P0001" || code === "22023")')
changes[root/f]=get(f)+'''
export function readPendingBeta2Opening(userId:string):PendingOpening|null {
 const raw=localStorage.getItem(storageKey(userId));
 if(!raw)return null;
 const r=JSON.parse(raw) as PendingOpening;
 if(typeof r.requestId!=="string"||typeof r.pack!=="string"||![1,5,10].includes(r.count)||(r.reward!==null&&typeof r.reward!=="string")||(r.useBonus!==undefined&&typeof r.useBonus!=="boolean"))throw new Error("Demande en attente invalide.");
 return r;
}
'''

# Explicit use of purchased bonus boosters. Ordinary stock stays separate.
f='src/routes/-index-page.tsx'
edit(f,'  acknowledgeBeta2Opening,','  acknowledgeBeta2Opening,\n  readPendingBeta2Opening,')
edit(f,'  const userId = session?.user.id;','''  const userId = session?.user.id;
  const [pendingOpening,setPendingOpening]=useState<ReturnType<typeof readPendingBeta2Opening>>(null);
  useEffect(()=>{
    if(!beta2||!userId){setPendingOpening(null);return;}
    try{setPendingOpening(readPendingBeta2Opening(userId));}catch{setPendingOpening(null);}
  },[beta2,userId]);''')
edit(f,'        openingLock.current = false;\n        setServerOpening(false);','''        openingLock.current = false;
        setServerOpening(false);
        try{setPendingOpening(readPendingBeta2Opening(userId));}catch{setPendingOpening(null);}''')
edit(f,'              <section className="min-w-0">','''              <section className="min-w-0">
                {beta2 && pendingOpening && <Button variant="hero" className="mb-4" disabled={busy} onClick={()=>void open(pendingOpening.count,pendingOpening.reward?`reward:${pendingOpening.reward}`:pendingOpening.pack,!!pendingOpening.useBonus)}>Reprendre le tirage en attente (sans double débit)</Button>}''')
edit(f,'async function open(count: number, category: string = pack)', 'async function open(count: number, category: string = pack, useBonus = false)')
edit(f,'import { readBeta2Collection }','import { readBeta2Missions } from "@/lib/missions.beta2";\nimport { readBeta2Collection }')
edit(f,'''  const dailyLogin = useMemo(() => { try { return getDailyLogin(); } catch { return { day: 1 }; } }, []);
  const readyQuests = useMemo(() => { try { return availableQuestCount(getQuestState(userId ?? null)); } catch { return 0; } }, [userId, opened]);''','''  const onlineMissions = useQuery({queryKey:["beta2-missions",userId??""],queryFn:readBeta2Missions,enabled:beta2&&!!userId,refetchInterval:beta2?15000:false});
  const dailyLogin = useMemo(() => { if(beta2){const day=onlineMissions.data?.login["day"];return {day:typeof day==="number"?day:1};}try { return getDailyLogin(); } catch { return { day: 1 }; } }, [onlineMissions.data]);
  const readyQuests = useMemo(() => { if(beta2)return onlineMissions.data?.ready??0;try { return availableQuestCount(getQuestState(userId ?? null)); } catch { return 0; } }, [userId, opened,onlineMissions.data]);''')

edit(f,'''      if (reward === "sceau_mythique") {
        toast.info("Sceau Mythique prochainement disponible.");
        return;
      }
''','')
edit(f,'''          reward,
          cards
''','''          reward,
          cards,
          useBonus
''')
edit(f,'''        setOpeningTranscendRate(
          getPackDropRate("transcendance", selectedPack.id)
        );
        setOpeningRateNote("TIRAGE SERVEUR");''','''        setOpeningTranscendRate(reward === "sceau_mythique" ? 0 : getPackDropRate("transcendance", selectedPack.id));
        setOpeningRateNote(reward === "sceau_mythique" ? "SCEAU MYTHIQUE" : "TIRAGE SERVEUR");''')
edit(f,'''        setPhase("opening");

        await new Promise(resolve => setTimeout(resolve, 600));''','''        setPhase(reward === "sceau_mythique" ? "reveal" : "opening");

        if (reward !== "sceau_mythique") await new Promise(resolve => setTimeout(resolve, 600));''')
edit(f,'''        await revealAfterOpening();

        acknowledgeBeta2Opening''','''        if (reward !== "sceau_mythique") await revealAfterOpening();

        acknowledgeBeta2Opening''')
edit(f,'''      toast.error("Sceau Mythique temporairement indisponible.");''','''      void open(1, "reward:sceau_mythique");''')
edit(f,'''                {!boosterZenPrice(pack) && game.data && Object.entries''','''                {beta2 && !boosterZenPrice(pack) && <Button variant="glass" className="mt-2 w-full" disabled={!ready || busy || game.isError || (game.data?.bonus_boosters ?? 0)<quantity} onClick={()=>void open(quantity, pack, true)}>Utiliser {quantity} booster(s) bonus · {game.data?.bonus_boosters ?? 0} disponibles</Button>}
                {!boosterZenPrice(pack) && game.data && Object.entries''')
edit(f,'''Tirage local sauvegardé dans ta collection.</p>''','''{beta2 ? "Tirage sauvegardé sur ton compte." : "Tirage local sauvegardé dans ta collection."}</p>''')
edit(f,''' : "Tirages locaux sauvegardés dans cette collection."}''',''' : beta2 ? "Tirages sauvegardés sur ton compte." : "Tirages locaux sauvegardés dans cette collection."}''')
# Server-backed secret hook and profile album state.
add('src/lib/secrets.beta2.ts','''import { z } from "zod";
import { readSecretQuests } from "./quests";
import { shopClient } from "./shop.beta2";
export async function readBeta2Secrets(userId:string){
 const {data,error}=await (await shopClient(userId)).rpc("secret_state");
 if(error)throw error;
 return readSecretQuests(data);
}
export async function readBeta2ProfileAlbums(userId:string){
 const {data,error}=await (await shopClient(userId)).rpc("album_state");
 if(error)throw error;
 return z.array(z.object({series:z.string(),claimed:z.boolean()})).parse(data).filter(a=>a.claimed).map(a=>a.series);
}
export async function claimBeta2BrowserSecret(userId:string,id:"word"|"konami"|"clicker",sequence:string[]){
 const {data,error}=await (await shopClient(userId)).rpc("claim_browser_secret",{_secret:id,_sequence:sequence});
 if(error)throw error;
 return z.object({id:z.literal(id),awarded:z.boolean(),zen:z.number().int().nonnegative(),xp:z.number().int().nonnegative()}).parse(data);
}''')
f='src/hooks/use-secret-quests.ts'
edit(f,'export function useSecretQuests() {','''import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { readBeta2Secrets } from "@/lib/secrets.beta2";
function useOnlineSecretQuests(){
 const {session}=useAuth();
 const id=session?.user.id??"";
 const query=useQuery({queryKey:["beta2-secrets",id],queryFn:()=>readBeta2Secrets(id),enabled:!!id,refetchInterval:10000});
 return {state:query.data??null,error:query.isError};
}
function useLocalSecretQuests() {''')
edit(f,'  return snapshot;\n}','  return snapshot;\n}\nexport const useSecretQuests = import.meta.env.MODE === "beta2" ? useOnlineSecretQuests : useLocalSecretQuests;')
f='src/components/SecretQuestEffects.tsx'
edit(f,'import { useEffect, useState }','import { useEffect, useRef, useState }')
edit(f,'export function SecretQuestEffects() {','''import { useAuth } from "@/hooks/use-auth";
import { useSecretQuests } from "@/hooks/use-secret-quests";
import { useQueryClient } from "@tanstack/react-query";
import { claimBeta2BrowserSecret } from "@/lib/secrets.beta2";
function OnlineSecretEffects(){
 const {session}=useAuth();
 const userId=session?.user.id??"";
 const qc=useQueryClient();
 const {state,error}=useSecretQuests();
 const seen=useRef<Set<SecretQuestId>|null>(null);
 const [queue,setQueue]=useState<SecretQuestId[]>([]);
 useEffect(()=>{
  if(!state||error)return;
  const next=new Set(state.claimed);
  if(seen.current){const fresh=[...next].filter(id=>!seen.current?.has(id));if(fresh.length)setQueue(old=>[...old,...fresh]);}
  seen.current=next;
 },[state,error]);
 useEffect(()=>{
  if(!userId)return;
  let keys:string[]=[];let clicks=0;let alive=true;
  const running=new Set<string>();
  async function unlock(id:"word"|"konami"|"clicker",sequence:string[]){
   if(!seen.current||seen.current.has(id)||running.has(id))return;
   running.add(id);
   try{await claimBeta2BrowserSecret(userId,id,sequence);if(alive)await Promise.all(["beta2-secrets","game","profile","beta2-missions"].map(key=>qc.invalidateQueries({queryKey:[key,userId]})));}
   catch{if(alive)toast.error("Succès secret non confirmé.");}finally{running.delete(id);}
  }
  function onKey(e:KeyboardEvent){
   if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||(e.target instanceof Element&&e.target.closest("input,textarea,select,[contenteditable]:not([contenteditable='false']),[role='textbox']"))){keys=[];return;}
   if(e.repeat)return;keys=[...keys,e.key.toLowerCase()].slice(-KONAMI.length);
   if(keys.slice(-WORD.length).join(",")===WORD.join(","))void unlock("word",WORD);
   if(keys.join(",")===KONAMI.join(","))void unlock("konami",KONAMI);
  }
  function onClick(e:MouseEvent){if(e.target instanceof Element&&e.target.closest("[data-secret-logo]")){if(++clicks===10){clicks=0;void unlock("clicker",Array(10).fill("logo"));}}else clicks=0;}
  window.addEventListener("keydown",onKey);window.addEventListener("click",onClick);
  return ()=>{alive=false;window.removeEventListener("keydown",onKey);window.removeEventListener("click",onClick);};
 },[userId,qc]);
 return <SecretReveal queue={queue} onClose={()=>setQueue(old=>old.slice(1))} online/>;
}
export function SecretQuestEffects(){return import.meta.env.MODE==="beta2"?<OnlineSecretEffects/>:<LegacySecretEffects/>;}
function LegacySecretEffects() {''')
edit(f,'''  const currentId = queue[0];''','''  return <SecretReveal queue={queue} onClose={()=>setQueue(old=>old.slice(1))}/>;
}
function SecretReveal({queue,onClose,online=false}:{queue:SecretQuestId[],onClose:()=>void,online?:boolean}){
  const currentId = queue[0];''')
edit(f,'          setQueue((current) => current.slice(1));','          onClose();')
edit(f,'''            Récompenses créditées :{" "}''','''            {online ? "Succès confirmé par le serveur : " : "Récompenses créditées : "}''')
# Mount only in authenticated Beta2 container, keyed to user.
f='src/components/Beta2Preview.tsx'
edit(f,'import { SiteHeader }','import { SecretQuestEffects } from "@/components/SecretQuestEffects";\nimport { SiteHeader }')
edit(f,'      <SiteHeader />\n','      <SiteHeader />\n      <SecretQuestEffects />\n')
# Only reveal discovered mission descriptions; do not leak undiscovered conditions in the UI.
f='src/routes/-eveil-page.tsx'
edit(f,'import { getBeta2Client }','import { useSecretQuests } from "@/hooks/use-secret-quests";\nimport { SECRET_QUESTS } from "@/lib/quests";\nimport { getBeta2Client }')
edit(f,'    <section aria-label={beta2 ? "Paliers majeurs"','    {beta2 && <OnlineSecretsPanel />}\n    <section aria-label={beta2 ? "Paliers majeurs"')
changes[root/f]=get(f)+'''
function OnlineSecretsPanel(){
 const {state,error}=useSecretQuests();
 return <section className="mt-8 rounded-2xl border border-violet-400/25 bg-violet-950/20 p-4"><h2 className="text-xl font-bold">Missions secrètes</h2><p className="mt-2 text-xs text-muted-foreground">{error?"Succès indisponibles":state?`${state.claimed.length} / ${SECRET_QUESTS.length} découverts`:"Chargement…"}</p>
 {state&&!error&&<div className="mt-4 grid gap-2 sm:grid-cols-2">{SECRET_QUESTS.map(q=><div key={q.id} className="rounded-xl border border-border p-3">{state.claimed.includes(q.id)?<><p className="font-bold text-amber-300">{q.name}</p><p className="text-xs text-muted-foreground">{q.action}</p></>:<p className="text-sm text-muted-foreground">🔒 Mission inconnue</p>}</div>)}</div>}
 </section>;
}
'''
# Profile extension: optional keys keep existing six-field callers source-compatible.
f='src/lib/profile-settings.beta2.ts'
edit(f,'      save_player_profile_settings: {','''      profile_extras_state: { Args: Record<PropertyKey, never>; Returns: Json };
      save_player_profile_settings_v2: { Args: { _settings: Json }; Returns: Json };
      save_player_profile_settings: {''')
edit(f,'  customBanner: customBannerSchema.nullable(),','''  customBanner: customBannerSchema.nullable(),
  equippedTitle: z.string().min(1).optional(),
  banner: z.enum(["solar","imperial","cosmic"]).optional(),''')
edit(f,'''      return data
        ? profileSettingsSchema.parse(data.settings)
        : defaultProfileSettings();''','''      const base = data ? profileSettingsSchema.parse(data.settings) : defaultProfileSettings();
      const extra = await profileClient().rpc("profile_extras_state");
      if(extra.error) throw extra.error;
      return profileSettingsSchema.parse({...base,...z.object({equippedTitle:z.string(),banner:z.enum(["solar","imperial","cosmic"])}).parse(extra.data)});''')
edit(f,'''    "save_player_profile_settings",
    { _settings: json }''','''    payload.equippedTitle !== undefined && payload.banner !== undefined ? "save_player_profile_settings_v2" : "save_player_profile_settings",
    { _settings: json }''')
f='src/components/PlayerProfileContent.tsx'
edit(f,'import { Beta2AccountSettings }','import { readBeta2ProfileAlbums } from "@/lib/secrets.beta2";\nimport { Beta2AccountSettings }')
edit(f,'''const useProfileQuests = beta2
  ? (_userId: string | null) => ({ state: null, error: false })
  : useQuests;

const useProfileSecrets = beta2
  ? () => ({ state: null, error: false })
  : useSecretQuests;''','''function useOnlineProfileQuests(userId:string|null){
  const q=useQuery({queryKey:["beta2-profile-albums",userId],queryFn:()=>readBeta2ProfileAlbums(userId??""),enabled:!!userId,staleTime:0});
  return {state:q.data?{albums:q.data}:null,error:q.isError};
}
const useProfileQuests = beta2 ? useOnlineProfileQuests : useQuests;
const useProfileSecrets = useSecretQuests;''')
edit(f,'      customBanner: value.customBanner ?? undefined,','      customBanner: value.customBanner ?? undefined,\n      equippedTitle: value.equippedTitle ?? "Novice Zenkai",\n      banner: value.banner ?? "solar",')
edit(f,'''          [],
          { unlocked: [], claimed: [], recycled: 0 },''','''          quests.state?.albums ?? [],
          secrets.state ?? { unlocked: [], claimed: [], recycled: 0 },''')
edit(f,'? online.isError || settings.isError','? online.isError || settings.isError || quests.error || secrets.error')
edit(f,'(beta2 ? !userId || !settings.data :','(beta2 ? !userId || !settings.data || !quests.state || !secrets.state :')
edit(f,'''          customBanner: next.customBanner ?? null,
''','''          customBanner: next.customBanner ?? null,
          equippedTitle: next.equippedTitle,
          banner: next.banner === "imperial" || next.banner === "cosmic" ? next.banner : "solar",
''')
edit(f,'            disabled={beta2}\n','',2)
edit(f,'''        {beta2 && (
          <p className="text-xs text-muted-foreground sm:col-span-2">
            La sauvegarde des titres et des bannières
            prédéfinies reste à raccorder.
          </p>
        )}
''','')
# Build a reviewable additive SQL migration using the authoritative MILESTONES source.
# Existing six-key settings are deliberately never rewritten.
milestones=re.findall(r'^\s*\[(\d+), "([^"\n]+)",',get('src/lib/economy.ts'),re.M)
assert len(milestones)==24,milestones
values=',\n'.join("(%s,'%s')"%(level,title.replace("'","''")) for level,title in milestones)
sql='''CREATE TABLE IF NOT EXISTS zenkai_private.profile_extras_v1 (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 equipped_title text NOT NULL DEFAULT 'Novice Zenkai',
 banner text NOT NULL DEFAULT 'solar' CHECK (banner IN ('solar','imperial','cosmic'))
);
ALTER TABLE zenkai_private.profile_extras_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zenkai_private.profile_extras_v1 FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.profile_extras_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); result jsonb;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=u) THEN RAISE EXCEPTION 'Profil indisponible' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('equippedTitle',equipped_title,'banner',banner) INTO result FROM zenkai_private.profile_extras_v1 WHERE user_id=u;
 RETURN coalesce(result,'{"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb);
END;
$fn$;
CREATE OR REPLACE FUNCTION public.save_player_profile_settings_v2(_settings jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); v_level integer; v_title text; v_banner text; base jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 SELECT level INTO STRICT v_level FROM public.profiles WHERE id=u FOR UPDATE;
 IF jsonb_typeof(_settings) IS DISTINCT FROM 'object' OR jsonb_typeof(_settings->'equippedTitle') IS DISTINCT FROM 'string' OR jsonb_typeof(_settings->'banner') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Parametres invalides' USING ERRCODE='22023'; END IF;
 v_title:=_settings->>'equippedTitle';v_banner:=_settings->>'banner';
 IF v_banner NOT IN ('solar','imperial','cosmic') THEN RAISE EXCEPTION 'Banniere verrouillee' USING ERRCODE='22023'; END IF;
 IF v_title NOT IN ('Novice Zenkai','Collectionneur')
 AND NOT EXISTS(SELECT 1 FROM (VALUES
'''+values+'''
 ) m(required_level,title) WHERE m.title=v_title AND v_level>=m.required_level)
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.secret_state()->'rewards') r WHERE r->>'title'=v_title)
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.album_state()) a WHERE (a->>'claimed')::boolean AND 'Maître '||(a->>'series')=v_title)
 THEN RAISE EXCEPTION 'Titre verrouille' USING ERRCODE='22023'; END IF;
 base:=public.save_player_profile_settings(_settings-ARRAY['equippedTitle','banner']);
 INSERT INTO zenkai_private.profile_extras_v1(user_id,equipped_title,banner) VALUES(u,v_title,v_banner) ON CONFLICT(user_id) DO UPDATE SET equipped_title=EXCLUDED.equipped_title,banner=EXCLUDED.banner;
 RETURN base||jsonb_build_object('equippedTitle',v_title,'banner',v_banner);
END;
$fn$;
REVOKE ALL ON FUNCTION public.profile_extras_state(),public.save_player_profile_settings_v2(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_extras_state(),public.save_player_profile_settings_v2(jsonb) TO authenticated;
'''
# Materialize the patch only after every assertion succeeds.
work=Path(os.environ['ZENKAI_WORK']);work.mkdir(parents=True,exist_ok=True)
(work/'profile-extras.sql').write_text(sql)
for p in changes:
 if p.exists():
  dest=work/'before'/p.relative_to(root);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
(work/'changed-files.txt').write_text(''.join(str(p.relative_to(root))+'\n' for p in changes))
for p,s in changes.items():
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(s);print('OK -',p.relative_to(root))
import hashlib,json
(work/'after-hashes.json').write_text(json.dumps({str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in changes}))
PY
# Verifier d'abord le code, avant tout changement permanent de la base.
echo '===== 2/5 - TYPESCRIPT ET GIT ====='
./node_modules/.bin/tsc --noEmit
git diff --check
export ZENKAI_FIXTURE="$ZENKAI_WORK/fixture.json"
export PGPASSWORD="$ZENKAI_BETA2_DB_PASSWORD"
DB='host=aws-0-eu-west-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.bhrmgwfwvnlhzztyihbl sslmode=verify-full'
DB="$DB sslrootcert=$HOME/.postgresql/zenkai-beta2.crt connect_timeout=15"
# Le DDL est lui-meme inclus dans la transaction de test : aucun changement permanent.
echo '===== 3/5 - TRANSACTIONS REELLES (ROLLBACK) ====='
{
cat <<'SQL'
BEGIN;
SET LOCAL statement_timeout='60s';
SET LOCAL lock_timeout='3s';
SQL
cat "$ZENKAI_WORK/profile-extras.sql"
cat <<'SQL'
SELECT gen_random_uuid() AS a,gen_random_uuid() AS request_buy,gen_random_uuid() AS request_seal \gset
INSERT INTO auth.users(id,email) VALUES(:'a',:'a'||'@zenkai-smoke.invalid');
INSERT INTO public.player_usernames(user_id,username,locked) VALUES(:'a','Test'||substr(replace(:'a','-',''),1,12),true) ON CONFLICT(user_id) DO NOTHING;
UPDATE public.profiles SET coins=100000,reward_packs='{"sceau_mythique":1}'::jsonb WHERE id=:'a';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',:'a',true) AS jwt_sub,set_config('request.jwt.claims',jsonb_build_object('sub',:'a','role','authenticated')::text,true) AS jwt_claims \gset
\warn BOUTIQUE ET STOCK BONUS
SELECT public.booster_shop_state()::jsonb AS shop \gset
SELECT (:'shop'::jsonb->>'enabled')::boolean AS shop_enabled,(:'shop'::jsonb->>'unit_price')::bigint AS unit_price \gset
\set bought 'null'
\set bonus_open 'null'
\if :shop_enabled
SELECT public.game_state()::jsonb AS before_buy \gset
SELECT public.buy_boosters(1,:'request_buy'::uuid,:'unit_price'::bigint)::jsonb AS bought \gset
SELECT public.buy_boosters(1,:'request_buy'::uuid,:'unit_price'::bigint)::jsonb AS replay_buy \gset
SELECT public.game_state()::jsonb AS after_buy \gset
SELECT 1 / CASE WHEN :'bought'::jsonb=:'replay_buy'::jsonb AND (:'bought'::jsonb->>'purchased')::int=1 AND (:'after_buy'::jsonb->>'bonus_boosters')::bigint=(:'before_buy'::jsonb->>'bonus_boosters')::bigint+1 AND (:'after_buy'::jsonb->>'coins')::bigint=(:'before_buy'::jsonb->>'coins')::bigint-:'unit_price'::bigint THEN 1 ELSE 0 END AS ok \gset
SELECT public.open_boosters(_pack=>'shonen',_count=>1,_request_id=>gen_random_uuid(),_use_bonus=>true)::jsonb AS bonus_open \gset
SELECT 1 / CASE WHEN (:'bonus_open'::jsonb->>'bonus_used')::int=1 AND (:'bonus_open'::jsonb->>'stock_used')::int=0 AND jsonb_array_length(:'bonus_open'::jsonb->'cards')=5 THEN 1 ELSE 0 END AS ok \gset
\else
\warn Boutique fermee par le serveur - achat non execute.
\endif
\warn SCEAU MYTHIQUE
SELECT public.redeem_mythic_seal(:'request_seal'::uuid)::jsonb AS seal \gset
SELECT public.redeem_mythic_seal(:'request_seal'::uuid)::jsonb AS replay_seal \gset
SELECT 1 / CASE WHEN :'seal'::jsonb=:'replay_seal'::jsonb AND jsonb_array_length(:'seal'::jsonb->'cards')=1 AND (:'seal'::jsonb->>'stock_used')::int=0 AND (:'seal'::jsonb->>'zen_cost')::int=0 THEN 1 ELSE 0 END AS ok \gset
SELECT public.game_state()::jsonb AS after_seal \gset
SELECT 1 / CASE WHEN coalesce((:'after_seal'::jsonb->'reward_packs'->>'sceau_mythique')::int,0)=0 THEN 1 ELSE 0 END AS ok \gset
\warn NOEL - RESPECT DU CALENDRIER SERVEUR
SELECT public.event_shop_state()::jsonb AS event \gset
SELECT (:'event'::jsonb->>'open')::boolean AS event_open \gset
\set christmas 'null'
\if :event_open
SELECT t->>'card_id' AS christmas_id,(t->>'price_zen')::bigint AS christmas_price FROM jsonb_array_elements(:'event'::jsonb->'offers') t WHERE (t->>'available')::boolean AND (t->>'affordable')::boolean AND NOT (t->>'owned')::boolean LIMIT 1 \gset
SELECT gen_random_uuid() AS request_event \gset
SELECT public.event_shop_buy_card(:'christmas_id',:'christmas_price'::bigint,:'request_event'::uuid)::jsonb AS christmas \gset
SELECT public.event_shop_buy_card(:'christmas_id',:'christmas_price'::bigint,:'request_event'::uuid)::jsonb AS replay_event \gset
SELECT 1 / CASE WHEN :'christmas'::jsonb=:'replay_event'::jsonb AND :'christmas'::jsonb->>'card_id'=:'christmas_id' THEN 1 ELSE 0 END AS ok \gset
\else
\warn Evenement ferme - calendrier conserve, aucune ouverture forcee.
\endif
\warn MISSIONS SECRETES
SELECT public.claim_browser_secret('konami',ARRAY['arrowup','arrowup','arrowdown','arrowdown','arrowleft','arrowright','arrowleft','arrowright','b','a'])::jsonb AS secret \gset
SELECT public.claim_browser_secret('konami',ARRAY['arrowup','arrowup','arrowdown','arrowdown','arrowleft','arrowright','arrowleft','arrowright','b','a'])::jsonb AS replay_secret \gset
SELECT 1 / CASE WHEN (:'secret'::jsonb->>'awarded')::boolean AND NOT (:'replay_secret'::jsonb->>'awarded')::boolean AND (:'replay_secret'::jsonb->>'zen')::int=0 THEN 1 ELSE 0 END AS ok \gset
SELECT public.secret_state()::jsonb AS secrets \gset
\warn TITRES ET BANNIERES
SELECT jsonb_build_object('bio','Test temporaire','avatarCardId',NULL,'avatarFrame','steel','showcaseCardIds',jsonb_build_array(NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),'equippedCosmetics','{}'::jsonb,'customBanner',NULL,'equippedTitle',:'secret'::jsonb->>'title','banner','cosmic') AS settings \gset
SELECT public.save_player_profile_settings_v2(:'settings'::jsonb)::jsonb AS profile \gset
SELECT public.profile_extras_state()::jsonb AS extras \gset
SELECT 1 / CASE WHEN :'extras'::jsonb->>'banner'='cosmic' AND :'extras'::jsonb->>'equippedTitle'=:'secret'::jsonb->>'title' THEN 1 ELSE 0 END AS ok \gset
SELECT set_config('zenkai.test_profile',:'settings',true) AS test_profile \gset
DO $test$
BEGIN
 BEGIN
  PERFORM public.save_player_profile_settings_v2(current_setting('zenkai.test_profile')::jsonb||'{"equippedTitle":"Zenkai Ultime"}');
  RAISE EXCEPTION 'Un titre verrouille a ete accepte';
 EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
 END;
 BEGIN
  PERFORM public.save_player_profile_settings_v2(current_setting('zenkai.test_profile')::jsonb||'{"banner":"ultimate-eclipse"}');
  RAISE EXCEPTION 'Une banniere payante a ete acceptee';
 EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
 END;
END;
$test$;
SELECT jsonb_build_object('user',:'a','shop',:'shop'::jsonb,'event',:'event'::jsonb,'bought',:'bought'::jsonb,'bonus_open',:'bonus_open'::jsonb,'christmas',:'christmas'::jsonb,'seal',:'seal'::jsonb,'secrets',:'secrets'::jsonb,'profile',:'profile'::jsonb,'extras',:'extras'::jsonb);
ROLLBACK;
SQL
} > "$ZENKAI_WORK/test.sql"
psql -X -w -qAt -v ON_ERROR_STOP=1 "$DB" -f "$ZENKAI_WORK/test.sql" > "$ZENKAI_FIXTURE" 2> "$ZENKAI_WORK/sql-tests.txt" || { cat "$ZENKAI_WORK/sql-tests.txt"; exit 1; }
cat "$ZENKAI_WORK/sql-tests.txt"
unset PGPASSWORD
python3 -B - <<'PYTEST'
import json,os
from pathlib import Path
f=json.loads(Path(os.environ['ZENKAI_FIXTURE']).read_text())
assert f['seal']['consumed_reward']=='sceau_mythique' and f['extras']['banner']=='cosmic'
print('OK - Transactions annulees; aucun compte de test conserve')
print('Boutique serveur :', 'ouverte' if f['shop']['enabled'] else 'fermee')
print('Noel serveur :', 'ouvert' if f['event']['open'] else 'ferme')
PYTEST
cat > "$TEST" <<'TS'
import { readFileSync } from "node:fs";
import { describe,expect,it,vi } from "vitest";
const {client}=vi.hoisted(()=>({client:{rpc:vi.fn(),auth:{getSession:vi.fn()}}}));
vi.mock("@/integrations/supabase/client.beta2",()=>({getBeta2Client:()=>client}));
import { boosterShopSchema,eventShopSchema } from "./shop.beta2";
import { parseBeta2Opening } from "./opening.beta2";
import { readBeta2Secrets } from "./secrets.beta2";
import { profileSettingsSchema } from "./profile-settings.beta2";
import type { Card } from "./cards";
const f=JSON.parse(readFileSync(process.env.ZENKAI_FIXTURE!,"utf8"));
client.auth.getSession.mockResolvedValue({data:{session:{user:{id:f.user}}},error:null});
client.rpc.mockResolvedValue({data:f.secrets,error:null});
describe("Contrats reels des derniers raccordements",()=>{
 it("boutique",()=>expect(boosterShopSchema.parse(f.shop).stock_type).toBe("bonus"));
 it("Noel",()=>expect(eventShopSchema.parse(f.event).event).toBe("noel-2026"));
 it("sceau",()=>{const card={id:f.seal.cards[0].card_id,rarity:"mythique"} as Card;expect(parseBeta2Opening(f.seal,{requestId:f.seal.request_id,pack:"shonen",count:1,reward:"sceau_mythique"},[card]).pulled).toHaveLength(1)});
 it("secrets",async()=>expect((await readBeta2Secrets(f.user)).claimed).toContain("konami"));
 it("profil",()=>expect(profileSettingsSchema.parse(f.profile).banner).toBe("cosmic"));
});
TS
./node_modules/.bin/vitest run "$TEST" --maxWorkers=1 --reporter=verbose 2>&1 | tee "$ZENKAI_WORK/contrats.txt"
rm -f "$TEST"
echo '===== 4/5 - COMPILATION BETA2 ====='
node --input-type=module <<'JS'
import {loadEnv} from 'vite';
import {spawnSync} from 'node:child_process';
const c=loadEnv('beta2',process.cwd(),'');
const id='bhrmgwfwvnlhzztyihbl',url=`https://${id}.supabase.co`,key=c.VITE_SUPABASE_PUBLISHABLE_KEY;
if(c.VITE_SUPABASE_URL!==url||!key) throw Error('Configuration Beta2 incorrecte');
const env=Object.fromEntries(Object.entries(process.env).filter(([n])=>!/PASSWORD|SECRET|TOKEN|SERVICE_ROLE|PRIVATE_KEY|DATABASE_URL|DIRECT_URL|POSTGRES|SUPABASE.*KEY/i.test(n)));
Object.assign(env,{NODE_ENV:'production',SUPABASE_PROJECT_ID:id,SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,VITE_SUPABASE_PROJECT_ID:id,VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,VITE_BOURSE_SUPABASE_URL:url,VITE_BOURSE_SUPABASE_KEY:key,VITE_BETA2_PRIVATE_PREVIEW:'0',VITE_BETA2_PUBLIC_RELEASE:'1'});
const r=spawnSync('npm',['run','build','--','--mode','beta2'],{env,stdio:'inherit'});if(r.error) throw r.error;process.exit(r.status??1);
JS
echo '===== 5/5 - INSTALLATION ADDITIVE DU PROFIL ====='
# Migration additive : ne jamais modifier les six champs lus par les versions anterieures.
MIGRATION=docs/sql/beta2/033_profile_extras.sql
if [ -e "$MIGRATION" ]; then
  echo "Migration 033 deja presente : arret pour ne pas ecraser un fichier."; exit 1
fi
{
 echo 'BEGIN;'
 echo "SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='30s';"
 cat "$ZENKAI_WORK/profile-extras.sql"
 echo "NOTIFY pgrst, 'reload schema';"
 echo 'COMMIT;'
} > "$ZENKAI_WORK/migration.sql"
PGPASSWORD="$ZENKAI_BETA2_DB_PASSWORD" psql -X -w -q -v ON_ERROR_STOP=1 "$DB" -f "$ZENKAI_WORK/migration.sql"
touch "$ZENKAI_WORK/migration-committed"
mkdir -p docs/sql/beta2
cp "$ZENKAI_WORK/migration.sql" "$MIGRATION"
echo '===== DERNIERS RACCORDEMENTS PRETS ====='
echo "Sauvegarde : $ZENKAI_WORK"
echo 'Boutique, bonus, Sceau Mythique, secrets, titres et bannieres raccordes.'
echo 'Dates de Noel conservees. Abonnements toujours inactifs.'
echo 'Version publique non modifiee. Pour publier la compilation validee :'
echo 'npx --yes wrangler@4.171.0 deploy --config .output/server/wrangler.json --name zenkai-beta-2'
)
