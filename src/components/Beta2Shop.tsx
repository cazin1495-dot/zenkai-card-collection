import { useEffect, useRef, useState } from "react";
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
}
