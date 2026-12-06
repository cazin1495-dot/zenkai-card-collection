import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShoppingBag, Coins, Gift, Package, Snowflake } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ZoomableCard } from "@/components/CardZoom";
import { useAuth } from "@/hooks/use-auth";
import { cardsQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import { readBoosterShop, readEventShop, pendingShopOrder, buyShopOrder, type ShopOrder } from "@/lib/shop.beta2";
import { BoosterArtwork } from "@/components/BoosterArtwork";
import { PACK_ARTWORK_BY_PACK } from "@/lib/cards";
import { CHRISTMAS_OFFERS } from "@/lib/christmas-cards";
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

  <div className="mt-8">
    <section className="relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-emerald-950 via-slate-950 to-red-950 p-6 text-center sm:p-12">

        {Array.from({ length: 28 }, (_, i) => (
          <span
            key={i}
            aria-hidden
            className="pointer-events-none absolute text-white/30 motion-safe:animate-pulse"
            style={{
              left: `${(i * 37) % 100}%`,
              top: `${(i * 23) % 100}%`,
              animationDelay: `${i * 0.17}s`,
            }}
          >
            ❄
          </span>
        ))}

        <div className="relative">
          <Gift className="mx-auto size-12 text-amber-300" />

          <p className="mt-4 text-xs font-bold tracking-widest text-amber-300">
            COLLECTION EVENEMENTIELLE
          </p>

          <h2 className="mt-3 font-display text-3xl font-black text-amber-200 sm:text-5xl">
            Noël Zenkai 2026
          </h2>

          <p className="mt-4 text-sm text-emerald-100/80 sm:text-base">
            Des cartes exclusives pour les fêtes de fin d'année.
          </p>

          <p className="mt-3 text-xs text-amber-200/70">
            Disponibles uniquement dans la boutique.
          </p>

          <div className="mx-auto mt-6 flex w-fit items-center gap-2 rounded-full border border-amber-400/40 bg-black/40 px-5 py-3 font-bold text-amber-300">
            <Coins className="size-5" />
            {event.data?.coins.toLocaleString("fr-FR") ?? "…"} Zen
          </div>
        </div>

      </section>

    <section className="mt-8">
      <h2 className="flex items-center gap-2 text-xl font-black text-amber-200">
        <Snowflake className="size-5"/>
        Cartes exclusives de Noël
      </h2>

      {event.isError || catalog.isError ? (
        <div className="mt-4 text-center">
          <p role="alert">Impossible de charger la boutique.</p>
          <Button variant="link" onClick={()=>{
            void event.refetch();
            void catalog.refetch();
          }}>Réessayer</Button>
        </div>
      ) : !event.data ? (
        <p className="mt-4 text-center">Chargement…</p>
      ) : event.data.open ? (
        <p className="mt-4 text-center font-bold text-emerald-400">
          Boutique de Noël ouverte
        </p>
      ) : (
        <p className="mt-4 text-center text-amber-200">
          Événement fermé
        </p>
      )}

      {event.data?.open && event.data.closes_at && (
        <p className="mt-2 text-center text-sm text-amber-200">
          Disponible jusqu'au {new Date(event.data.closes_at).toLocaleString("fr-FR", {
            timeZone: "Europe/Paris"
          })}
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {event.data?.offers.map(offer => {
          const card = byId.get(offer.card_id)
            ?? CHRISTMAS_OFFERS.find(
              item => item.card.id === offer.card_id
            )?.card;

          return (
            <article key={offer.card_id}
              className="flex h-full min-w-0 flex-col rounded-2xl border border-amber-400/30 bg-gradient-to-b from-emerald-950/70 to-black/60 p-2 sm:p-4">

              <p className="mb-2 text-center text-[10px] font-bold text-amber-300">
                EXCLUSIVITÉ NOËL 2026
              </p>

              <div className="mx-auto w-full max-w-56 shrink-0">
                {card ? <ZoomableCard card={card}/> :
                  <p>Illustration en cours de chargement</p>}
              </div>

              <h3 className="mt-3 flex flex-1 items-center justify-center text-center text-sm font-bold">
                {offer.name}
              </h3>

              <p className="text-center text-xs text-muted-foreground">
                {card?.series}
              </p>

              <p className="my-3 flex items-center justify-center gap-1 font-bold text-amber-300">
                <Coins className="size-4"/>
                {offer.price_zen.toLocaleString("fr-FR")} Zen
              </p>

              <Button
                type="button"
                className="mt-auto h-auto min-h-11 w-full whitespace-normal bg-emerald-700 text-white hover:bg-emerald-600"
                disabled={
                  unavailable ||
                  event.isError ||
                  catalog.isError ||
                  !event.data?.open ||
                  !card ||
                  offer.owned ||
                  offer.already_purchased ||
                  !offer.available ||
                  !offer.affordable
                }
                onClick={()=>{
                  if(window.confirm(
                    `Acheter ${offer.name} pour ${offer.price_zen} Zen ?`
                  )) void buy({
                    kind:"christmas",
                    cardId:offer.card_id,
                    total:offer.price_zen,
                    requestId:crypto.randomUUID()
                  });
                }}
              >
                {offer.owned || offer.already_purchased
                  ? "Déjà possédée"
                  : !offer.available
                    ? "Prochainement"
                    : !offer.affordable
                      ? "Zen insuffisants"
                      : "Acheter"}
              </Button>
            </article>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Tes achats sont enregistrés sur ton compte Zenkai
        et synchronisés entre tes appareils.
      </p>
    </section>
  </div>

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
<div className="mt-8 flex justify-center"><Button variant="glass" asChild><Link to="/collection">Ma collection</Link></Button></div>
 </div>;
}
