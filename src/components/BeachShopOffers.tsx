import { useState } from "react";
import { AnimeCard } from "@/components/AnimeCard";
import { Button } from "@/components/ui/button";
import { BEACH_OFFERS } from "@/lib/beach-cards";
import type { BeachShopState, ShopOrder } from "@/lib/shop.beta2";

type Props = {
  state?: BeachShopState | undefined;
  failed: boolean;
  loading: boolean;
  blocked: boolean;
  retry: () => void;
  buy: (order: ShopOrder) => void;
};

export function BeachShopOffers({ state, failed, loading, blocked, retry, buy }: Props) {
  const [selected, setSelected] = useState<{ cardId: string; total: number } | null>(null);
  const current = failed ? undefined : state;
  const isOpen = current?.enabled === true && current.open === true;
  const offerFor = (id: string) => current?.offers.find(offer => offer.card_id === id);
  const canBuy = (id: string, total: number) => {
    const offer = offerFor(id);
    return !blocked && isOpen && !!offer && offer.available && offer.on_sale &&
      !offer.owned && !offer.already_purchased && offer.affordable && offer.price_zen === total;
  };
  const confirmationValid = selected !== null && canBuy(selected.cardId, selected.total);

  return (
    <section className="zenkai-beach-offers" aria-labelledby="beach-offers-title">
      <div className="zenkai-beach-offers-heading">
        <p className="zenkai-beach-overline">COLLECTION EXCLUSIVE</p>
        <h2 id="beach-offers-title">Personnages Plage</h2>
        <p>8 cartes mythiques · Un achat par personnage · Aucun drop en booster</p>
        <p role="status">{failed ? "Boutique indisponible — aucun achat possible." : loading ? "Vérification des offres…" : isOpen ? "Boutique ouverte" : "Boutique fermée — aucun achat disponible pour le moment."}</p>
        {failed && <Button variant="outline" onClick={retry}>Réessayer</Button>}
      </div>
      <div className="zenkai-beach-offers-grid">
        {BEACH_OFFERS.map(({ card, priceZen }) => {
          const offer = offerFor(card.id);
          const total = offer?.price_zen ?? priceZen;
          const owned = !!offer && (offer.owned || offer.already_purchased);
          const label = owned ? "Déjà obtenue" : !isOpen || !offer?.available || !offer.on_sale ? "Indisponible" : !offer.affordable ? "Zen insuffisants" : "Acheter";
          return (
            <article key={card.id} className="zenkai-beach-offer">
              <AnimeCard card={card} staticEffects />
              <p className="zenkai-beach-offer-price">{total.toLocaleString("fr-FR")} Zen</p>
              <Button className="zenkai-beach-buy" disabled={!canBuy(card.id,total) || selected !== null}
                aria-label={`${label} ${card.name}`} onClick={() => {
                  if (canBuy(card.id,total)) setSelected({cardId:card.id,total});
                }}>{label}</Button>
              {selected && selected.cardId === card.id && (
                <div className="zenkai-beach-confirm" role="group" aria-label="Confirmation d’achat Plage">
                  <p>Confirmer l’achat de {card.name} pour {selected.total.toLocaleString("fr-FR")} Zen ?</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => setSelected(null)}>Annuler</Button>
                    <Button disabled={!confirmationValid} onClick={() => {
                      if (!selected || !canBuy(selected.cardId, selected.total)) return;
                      const order: ShopOrder = { kind:"beach", ...selected, requestId:crypto.randomUUID() };
                      setSelected(null);
                      buy(order);
                    }}>Confirmer l’achat</Button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
