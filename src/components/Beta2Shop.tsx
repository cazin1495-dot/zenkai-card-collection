import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag, Coins, Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { gameQuery } from "@/lib/game";
import { pendingShopOrder, buyShopOrder, readBeachShop, type ShopOrder } from "@/lib/shop.beta2";
import { BeachShopPreview, BeachShopShell, BeachShopLinks } from "@/components/BeachShopPreview";
import { BeachShopOffers } from "@/components/BeachShopOffers";
import { AdventCalendar } from "@/components/AdventCalendar";
import { adventStateQuery, adventClosed, adventAvailableCount } from "@/lib/advent.beta2";
export function Beta2Shop(){
 const {session}=useAuth();
 const userId=session?.user.id ?? "";
 return userId ? <Shop key={userId} userId={userId}/> : <BeachShopShell><p className="zenkai-beach-notice">Connexion requise.</p></BeachShopShell>;
}
function Shop({userId}:{userId:string}){
 const qc=useQueryClient();
 const game=useQuery(gameQuery(userId));
 const beach=useQuery({queryKey:["beta2-beach-shop",userId],queryFn:()=>readBeachShop(userId),staleTime:0,retry:false,refetchInterval:60000});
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
  finally{refreshPending();try{await Promise.all(["game","profile","collection","beta2-booster-shop","beta2-event-shop","beta2-beach-shop","beta2-albums","beta2-secrets","beta2-missions","beta2-recycle-quote"].map(key=>qc.invalidateQueries({queryKey:[key,userId]})));}finally{lock.current=false;setBusy(false);}}
 }
 return <BeachShopShell balance={<><Coins className="size-5 shrink-0" aria-hidden/><div><span className="zenkai-beach-wallet-label">TON SOLDE</span><p>{game.isError?"Solde indisponible":`${game.data?.coins.toLocaleString("fr-FR")??"…"} Zen`}</p></div></>}>
  {storageError && <p className="zenkai-beach-notice" role="alert">Stockage des demandes indisponible. Aucun achat possible.</p>}
  {pending && <Button className="zenkai-beach-pending" disabled={busy||storageError} onClick={()=>void buy(pending)}>Confirmer l'achat en attente (sans double débit)</Button>}

  {showAdvent && <nav aria-label="Rubriques de la boutique" className="zenkai-beach-tabs">
    <Button type="button" aria-pressed={tab==="shop"} variant={tab==="shop"?"default":"outline"} className="zenkai-beach-tab" onClick={()=>setTab("shop")}><ShoppingBag className="size-4 shrink-0"/> Boutique</Button>
    <Button type="button" aria-pressed={tab==="advent"} variant={tab==="advent"?"default":"outline"} className="zenkai-beach-tab" onClick={()=>setTab("advent")}><Gift className="size-4 shrink-0"/> Calendrier de l’Avent{availableGifts>0 && <span aria-label={`${availableGifts} cadeaux disponibles`} className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{availableGifts}</span>}</Button>
  </nav>}
  {showAdvent && tab==="advent" ? <div className="zenkai-beach-advent"><AdventCalendar userId={userId} state={advent.data} failed={advent.isError} retry={()=>void advent.refetch()}/></div> : <>
    <BeachShopPreview offers={<BeachShopOffers state={beach.data} failed={beach.isError} loading={beach.isPending} blocked={busy||storageError||!!pending} retry={()=>void beach.refetch()} buy={order=>void buy(order)} />} />
    <BeachShopLinks />
  </>}
 </BeachShopShell>;
}
