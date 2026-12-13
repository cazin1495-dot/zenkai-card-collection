import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Gift, Snowflake } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ZoomableCard } from "@/components/CardZoom";
import { christmasOffersAt } from "@/lib/christmas-cards";
import { buyChristmasCard } from "@/lib/christmas-shop";
import { getGuestState } from "@/lib/guest-collection";

export function ChristmasShopPage() {
  const queryClient = useQueryClient();

  const player = useQuery({
    queryKey: ["guest-christmas-state"],
    queryFn: getGuestState,
  });

  useEffect(() => {
    const refresh = () => {
      void queryClient.invalidateQueries({
        queryKey: ["guest-christmas-state"],
      });
    };

    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [queryClient]);

  function buy(cardId: string) {
    const offer = christmasOffersAt().find(
      item => item.card.id === cardId
    );

    if (!offer || offer.priceZen === null) return;

    if (!window.confirm(
      `Acheter ${offer.card.name} pour ${offer.priceZen} Zen ?`
    )) return;

    try {
      const card = buyChristmasCard(cardId);

      toast.success(`${card.name} ajouté à ta collection !`);

      void queryClient.invalidateQueries({
        queryKey: ["guest-collection"],
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Achat impossible."
      );
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-3 py-8 sm:px-6">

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

          <h1 className="mt-3 font-display text-3xl font-black text-amber-200 sm:text-5xl">
            Noël Zenkai 2026
          </h1>

          <p className="mt-4 text-sm text-emerald-100/80 sm:text-base">
            Des cartes exclusives pour les fêtes de fin d'année.
          </p>

          <p className="mt-3 text-xs text-amber-200/70">
            Disponibles uniquement dans la boutique.
          </p>

          <div className="mx-auto mt-6 flex w-fit items-center gap-2 rounded-full border border-amber-400/40 bg-black/40 px-5 py-3 font-bold text-amber-300">
            <Coins className="size-5" />
            {player.data?.zen.toLocaleString("fr-FR") ?? "…"} Zen locaux
          </div>
        </div>

      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-xl font-black text-amber-200">
          <Snowflake className="size-5" />
          Cartes exclusives de Noël
        </h2>

        {player.isError && (
          <p role="alert" className="mt-4 text-red-400">
            Solde ou collection indisponible.
          </p>
        )}

        {christmasOffersAt().length === 0 && (
          <div className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-950/30 p-10 text-center">
            <Gift className="mx-auto size-12 text-amber-300/70" />
            <h3 className="mt-4 text-lg font-bold text-amber-200">
              Les cadeaux se préparent...
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Les premières cartes exclusives arrivent bientôt.
            </p>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {christmasOffersAt().map(offer => {
            const price = offer.priceZen;

            const owned = !!player.data?.rows.some(
              row => row.card_id === offer.card.id
            );

            const available =
              offer.onSale &&
              price !== null &&
              Number.isSafeInteger(price) &&
              price > 0;

            const affordable =
              price !== null &&
              player.data !== undefined &&
              player.data.zen >= price;

            return (
              <article
                key={offer.card.id}
                className="flex h-full min-w-0 flex-col rounded-2xl border border-amber-400/30 bg-gradient-to-b from-emerald-950/70 to-black/60 p-2 sm:p-4"
              >
                <p className="mb-2 text-center text-[10px] font-bold text-amber-300">
                  EXCLUSIVITE NOËL 2026
                </p>

                <div className="mx-auto w-full max-w-56 shrink-0">
                  <ZoomableCard card={offer.card} />
                </div>

                <h3 className="mt-3 flex flex-1 items-center justify-center text-center text-sm font-bold">
                  {offer.card.name}
                </h3>

                <p className="text-center text-xs text-muted-foreground">
                  {offer.card.series}
                </p>

                <p className="my-3 flex items-center justify-center gap-1 font-bold text-amber-300">
                  <Coins className="size-4" />
                  {price === null
                    ? "Prix à définir"
                    : `${price.toLocaleString("fr-FR")} Zen`}
                </p>

                <Button
                  type="button"
                  disabled={
                    player.isError ||
                    owned ||
                    !available ||
                    !affordable
                  }
                  onClick={() => buy(offer.card.id)}
                  className="mt-auto h-auto min-h-11 w-full whitespace-normal bg-emerald-700 text-white hover:bg-emerald-600"
                >
                  {owned
                    ? "Déjà possédée"
                    : !available
                    ? "Prochainement"
                    : !player.data
                    ? "Chargement…"
                    : !affordable
                    ? "Zen insuffisants"
                    : "Acheter"}
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="glass" asChild>
          <Link to="/collection">Ma collection</Link>
        </Button>

        <Button variant="glass" asChild>
          <Link to="/">Retour aux boosters</Link>
        </Button>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Tes achats, tes Zen et ta collection sont enregistrés sur cet appareil.
      </p>
    </main>
  );
}
