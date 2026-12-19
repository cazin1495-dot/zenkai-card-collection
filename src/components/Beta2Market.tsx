import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cardsQuery, collectionQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import { isEventExclusiveCardId } from "@/lib/event-card-policy";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import {
  MARKET_PAGE_SIZE,
  readBeta2Market,
  publishBeta2Sale,
  publishBeta2Auction,
  buyBeta2Listing,
  bidBeta2Listing,
  buyoutBeta2Auction,
  cancelBeta2Listing,
} from "@/lib/market.beta2";

const formatZen = (value: number) =>
  value.toLocaleString("fr-FR") + " Zen";

export function Beta2Market() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const qc = useQueryClient();
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [page, setPage] = useState(0);
  const [copyId, setCopyId] = useState("");
  const [kind, setKind] = useState<"fixed" | "auction">("fixed");
  const [price, setPrice] = useState("");
  const [buyout, setBuyout] = useState("");
  const [duration, setDuration] = useState(1440);
  const [bids, setBids] = useState<Record<string, string>>({});

  const cards = useQuery(cardsQuery);

  const owned = useQuery({
    ...collectionQuery(userId),
    enabled: !!userId,
  });

  const game = useQuery({
    ...gameQuery(userId),
    enabled: !!userId,
  });

  const market = useQuery({
    queryKey: ["beta2-market", userId, history, page],
    queryFn: () => readBeta2Market(page, history),
    enabled: !!userId,
    refetchInterval: 10000,
  });

  const catalogue = useMemo(() =>
    new Map((cards.data ?? []).map(card => [card.id, card])),
    [cards.data]
  );

  const eligible = (owned.data ?? []).filter(copy =>
    catalogue.has(copy.card_id) && catalogue.get(copy.card_id)?.rarity !== "secrete" &&
    !isEventExclusiveCardId(copy.card_id)
  );

  async function run(action: () => Promise<unknown>) {
    if (!userId || lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      const current = await getBeta2Client().auth.getSession();

      if (
        current.error ||
        current.data.session?.user.id !== userId
      ) {
        throw new Error("Session indisponible.");
      }

      await action();
      toast.success("Transaction confirmée.");
    } catch {
      toast.error(
        "Transaction non confirmée. Actualise tes données avant de réessayer."
      );
    } finally {
      try {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["beta2-market"] }),
          qc.invalidateQueries({ queryKey: collectionQuery(userId).queryKey }),
          qc.invalidateQueries({ queryKey: gameQuery(userId).queryKey }),
          qc.invalidateQueries({ queryKey: ["beta2-recycle-quote", userId] }),
          qc.invalidateQueries({ queryKey: ["profile", userId] }),
          qc.invalidateQueries({ queryKey: ["beta2-notifications", userId] }),
        ]);
      } finally {
        lock.current = false;
        setBusy(false);
      }
    }
  }

  async function publish() {
    const amount = Number(price);
    const immediate = buyout.trim() ? Number(buyout) : null;

    if (
      !eligible.some(copy => copy.id === copyId) ||
      !Number.isSafeInteger(amount) ||
      amount < 1
    ) {
      toast.error("Choisis une carte et un prix valide.");
      return;
    }

    if (
      kind === "auction" &&
      immediate !== null &&
      (!Number.isSafeInteger(immediate) || immediate <= amount)
    ) {
      toast.error("L'achat immédiat doit dépasser le prix de départ.");
      return;
    }

    if (!window.confirm("Confirmer cette mise en vente ?")) return;

    await run(() => kind === "fixed"
      ? publishBeta2Sale(userId, copyId, amount, duration)
      : publishBeta2Auction(
          userId, copyId, amount, duration, immediate
        )
    );
  }

  if (!session) {
    return <p className="p-6">Connecte-toi pour accéder au marché.</p>;
  }

  const unavailable =
    cards.isError || owned.isError ||
    game.isError || market.isError;

  return (
    <section className="mx-auto max-w-6xl space-y-5 p-4">
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="text-2xl font-black text-primary">
          Marché Zenkai
        </h2>
        <strong className="text-amber-300">
          {game.data && !game.isError
            ? formatZen(game.data.coins)
            : "Solde indisponible"}
        </strong>
      </div>

      {unavailable && <p role="alert" className="text-destructive">
        Données serveur indisponibles.
        <Button variant="link" onClick={() => {
          void cards.refetch();
          void owned.refetch();
          void game.refetch();
          void market.refetch();
        }}>Réessayer</Button>
      </p>}

      <div className="space-y-3 rounded-2xl border border-primary/30 bg-surface p-4">
        <h3 className="font-bold text-amber-300">
          Mettre une carte en vente
        </h3>

        <select
          aria-label="Carte à vendre"
          className="w-full rounded-lg border bg-background p-3"
          value={copyId}
          disabled={busy || unavailable}
          onChange={event => setCopyId(event.target.value)}
        >
          <option value="">Choisir une carte</option>
          {eligible.map(copy => (
            <option key={copy.id} value={copy.id}>
              {catalogue.get(copy.card_id)?.name ?? copy.card_id}
              {copy.transcended ? " · Transcendance" : ""}
              {" · "}{copy.id.slice(0, 8)}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={kind === "fixed" ? "hero" : "glass"}
            disabled={busy}
            onClick={() => setKind("fixed")}
          >Vente directe</Button>

          <Button
            variant={kind === "auction" ? "hero" : "glass"}
            disabled={busy}
            onClick={() => setKind("auction")}
          >Enchères</Button>
        </div>

        <Input
          aria-label="Prix en Zen"
          type="number"
          min={1}
          step={1}
          placeholder={kind === "fixed" ? "Prix en Zen" : "Prix de départ"}
          value={price}
          disabled={busy}
          onChange={event => setPrice(event.target.value)}
        />

        <>
          <select
            aria-label={kind === "auction" ? "Durée de l'enchère" : "Durée de la vente"}
            className="w-full rounded-lg border bg-background p-3"
            disabled={busy}
            value={duration}
            onChange={event => setDuration(Number(event.target.value))}
          >
            <option value={60}>1 heure</option>
            <option value={360}>6 heures</option>
            <option value={720}>12 heures</option>
            <option value={1440}>24 heures</option>
            <option value={2880}>48 heures</option>
          </select>

          {kind === "auction" && <Input
            aria-label="Prix d'achat immédiat"
            type="number"
            min={1}
            step={1}
            placeholder="Achat immédiat (facultatif)"
            value={buyout}
            disabled={busy}
            onChange={event => setBuyout(event.target.value)}
          />}
        </>

        <Button variant="hero"
          disabled={busy || unavailable || !copyId || !price}
          onClick={publish}>
          Publier l'annonce
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={!history ? "hero" : "glass"}
          disabled={busy}
          onClick={() => { setHistory(false); setPage(0); }}
        >Annonces disponibles</Button>

        <Button
          variant={history ? "hero" : "glass"}
          disabled={busy}
          onClick={() => { setHistory(true); setPage(0); }}
        >Mes transactions</Button>
      </div>

      {market.isPending && <p>Chargement du marché…</p>}

      {market.data?.length === 0 && !market.isError &&
        <p className="text-muted-foreground">
          Aucune annonce pour le moment.
        </p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(market.data ?? []).map(listing => {
          const card = catalogue.get(listing.card_id);
          const own = listing.seller_id === userId;
          const active = listing.status === "active";
          const endsAt = listing.kind === "fixed" ? listing.expires_at : listing.auction_ends_at;
          const expired = !!endsAt && Date.parse(endsAt) <= Date.now();

          return <article key={listing.id}
            className="space-y-3 rounded-xl border border-primary/20 bg-surface p-3">

            <div className="flex gap-3">
              {card?.image_url && <img
                loading="lazy"
                src={card.image_url}
                alt=""
                className="h-24 w-16 rounded-lg object-cover"
              />}

              <div>
                <h3 className="font-bold">
                  {card?.name ?? listing.card_id}
                </h3>

                {listing.card_form !== "base" &&
                  <p className="text-amber-300">
                    Transcendance
                  </p>}

                <p className="text-xs text-muted-foreground">
                  Vendeur : {listing.seller_name}
                </p>

                <p className="font-bold text-amber-300">
                  {formatZen(
                    listing.auction_final_price ??
                    listing.auction_bid ??
                    listing.price
                  )}
                </p>

                <p className="text-xs">
                  {listing.kind === "auction" ? "Enchères" : "Vente directe"}
                  {" · "}
                  {active
                    ? expired ? "Terminée" : "Disponible"
                    : listing.status === "sold" ? "Vendue" : "Annulée"}
                </p>
              </div>
            </div>

            {listing.is_highest_bidder && active &&
              <p className="text-sm text-emerald-400">
                Tu es le meilleur enchérisseur.
              </p>}

            {endsAt &&
              <p className="text-xs text-muted-foreground">
                Fin : {new Date(endsAt)
                  .toLocaleString("fr-FR")}
              </p>}

            {active && own && <Button
              variant="outline"
              disabled={busy || unavailable}
              onClick={() => {
                if (window.confirm("Annuler cette annonce ?")) {
                  void run(() => cancelBeta2Listing(listing));
                }
              }}
            >Annuler la vente</Button>}

            {active && !own && !expired && listing.kind === "fixed" &&
              <Button variant="hero"
                disabled={busy || unavailable}
                onClick={() => {
                  if (window.confirm(
                    `Acheter pour ${formatZen(listing.price)} ?`
                  )) {
                    void run(() => buyBeta2Listing(listing));
                  }
                }}
              >Acheter</Button>}

            {active && !own && !expired && listing.kind === "auction" &&
              <div className="space-y-2">
                <Input
                  aria-label="Montant de l'enchère"
                  type="number"
                  min={listing.price}
                  step={1}
                  placeholder="Ton enchère en Zen"
                  disabled={busy}
                  value={bids[listing.id] ?? ""}
                  onChange={event => {
                    const value = event.target.value;
                    setBids(previous => ({
                      ...previous, [listing.id]: value
                    }));
                  }}
                />

                <Button variant="hero"
                  disabled={busy || unavailable}
                  onClick={() => {
                    const amount = Number(bids[listing.id]);

                    if (!Number.isSafeInteger(amount) || amount < 1) {
                      toast.error("Montant invalide.");
                      return;
                    }

                    if (window.confirm(
                      `Confirmer ${formatZen(amount)} ?`
                    )) {
                      void run(() =>
                        bidBeta2Listing(userId, listing.id, amount)
                      );
                    }
                  }}
                >Enchérir</Button>

                {listing.buyout_price !== null &&
                  <Button variant="glass"
                    disabled={busy || unavailable}
                    onClick={() => {
                      if (window.confirm("Confirmer l'achat immédiat ?")) {
                        void run(() => buyoutBeta2Auction(userId, listing));
                      }
                    }}
                  >Achat immédiat · {formatZen(listing.buyout_price)}</Button>}
              </div>}
          </article>;
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Button variant="glass"
          disabled={busy || page === 0}
          onClick={() => setPage(previous => previous - 1)}>
          Précédent
        </Button>

        <span>Page {page + 1}</span>

        <Button variant="glass"
          disabled={busy || (market.data?.length ?? 0) < MARKET_PAGE_SIZE}
          onClick={() => setPage(previous => previous + 1)}>
          Suivant
        </Button>
      </div>
    </section>
  );
}
