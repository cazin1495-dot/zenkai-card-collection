import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShoppingBag, Coins, Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { gameQuery } from "@/lib/game";
import { pendingShopOrder, buyShopOrder, type ShopOrder } from "@/lib/shop.beta2";
import { BeachShopPreview } from "@/components/BeachShopPreview";
import { AdventCalendar } from "@/components/AdventCalendar";
import { adventStateQuery, adventClosed, adventAvailableCount } from "@/lib/advent.beta2";
export function Beta2Shop(){
 const {session}=useAuth();
 const userId=session?.user.id ?? "";
 return userId ? <Shop key={userId} userId={userId}/> : <p className="p-8 text-center">Connexion requise.</p>;
}
function Shop({userId}:{userId:string}){
 const qc=useQueryClient();
 const game=useQuery(gameQuery(userId));
 const advent=useQuery(adventStateQuery(userId));
 const [tab,setTab]=useState<"shop"|"advent">("shop");
 const showAdvent=!advent.data || !adventClosed(advent.data);
 const availableGifts=advent.data && !advent.isError ? adventAvailableCount(advent.data) : 0;
 useEffect(()=>{
  const state=advent.data;
  if(!state?.active)return;
  const boundary=state.next_unlock_at ?? state.closes_at;
  const delay=Math.max(0,Date.parse(boundary)-Date.parse(state.server_time));
  const timer=window.setTimeout(()=>void qc.invalidateQueries({queryKey:["beta2-advent-2026",userId]}),delay+100);
  return ()=>window.clearTimeout(timer);
 },[advent.data,qc,userId]);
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
 return <div className="game-page mx-auto max-w-6xl px-4 py-8 sm:px-6">
  <p className="game-eyebrow"><ShoppingBag className="size-4"/> BOUTIQUE ZENKAI</p><h1 className="mt-3 text-3xl font-black sm:text-4xl">Boutique</h1>
  <p className="mt-5 flex items-center gap-2 text-sm text-rarity-legendaire"><Coins className="size-4"/>{game.isError?"Solde indisponible":`${game.data?.coins.toLocaleString("fr-FR")??"…"} Zen`}</p>
  {storageError && <p role="alert">Stockage des demandes indisponible. Aucun achat possible.</p>}
  {pending && <Button className="mt-4" disabled={busy||storageError} onClick={()=>void buy(pending)}>Confirmer l'achat en attente (sans double débit)</Button>}

  {showAdvent && <nav aria-label="Rubriques de la boutique" className="mt-6 grid grid-cols-2 gap-2">
    <Button type="button" aria-pressed={tab==="shop"} variant={tab==="shop"?"default":"outline"} className="h-auto min-h-12 whitespace-normal" onClick={()=>setTab("shop")}><ShoppingBag className="size-4 shrink-0"/> Boutique</Button>
    <Button type="button" aria-pressed={tab==="advent"} variant={tab==="advent"?"default":"outline"} className="relative h-auto min-h-12 whitespace-normal" onClick={()=>setTab("advent")}><Gift className="size-4 shrink-0"/> Calendrier de l’Avent{availableGifts>0 && <span aria-label={`${availableGifts} cadeaux disponibles`} className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{availableGifts}</span>}</Button>
  </nav>}
  {showAdvent && tab==="advent" ? <AdventCalendar userId={userId} state={advent.data} failed={advent.isError} retry={()=>void advent.refetch()}/> : <>
  <BeachShopPreview />

<div className="mt-8 flex justify-center"><Button variant="glass" asChild><Link to="/collection">Ma collection</Link></Button></div>
 </>}
 </div>;
}
