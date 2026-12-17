import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { WishlistCardList } from "@/components/WishlistCardList";
import {
  wishlistKey,
  wishlistQuery,
  setCardWishlist,
} from "@/lib/wishlist.beta2";
import type { Card } from "@/lib/cards";

type Props = {
  userId: string;
  catalog: readonly Card[];
};

export function Wishlist({ userId, catalog }: Props) {
  const qc = useQueryClient();
  const query = useQuery(wishlistQuery(userId));

  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function changeCard(
    cardId: string,
    wanted: boolean
  ) {
    if (
      !userId ||
      !query.data ||
      query.isError ||
      lock.current
    ) {
      return;
    }

    if (query.data.includes(cardId) === wanted) {
      return;
    }

    lock.current = true;
    setBusy(true);

    const key = wishlistKey(userId);

    try {
      await qc.cancelQueries({
        queryKey: key,
        exact: true,
      });

      await setCardWishlist(
        userId,
        cardId,
        wanted
      );

      qc.setQueryData<string[]>(
        key,
        previous => {
          const current = previous ?? query.data;

          return wanted
            ? Array.from(new Set([...current, cardId]))
            : current.filter(id => id !== cardId);
        }
      );

      toast.success(
        wanted
          ? "Carte ajoutée à ta liste d'envies."
          : "Carte retirée de ta liste d'envies."
      );
    } catch {
      toast.error(
        "Impossible de modifier ta liste d'envies."
      );
    } finally {
      try {
        await qc.invalidateQueries({
          queryKey: key,
          exact: true,
        });
      } finally {
        lock.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <section
      aria-label="Ma liste d'envies"
      className="space-y-4 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold">
            <Heart
              aria-hidden="true"
              className="h-5 w-5 text-primary"
            />
            Ma liste d'envies
          </h3>

          <p className="mt-1 text-xs text-muted-foreground">
            Indique à tes amis les cartes que tu recherches.
          </p>
        </div>

        {!query.isError && query.data && (
          <Button
            type="button"
            size="sm"
            variant={adding ? "outline" : "default"}
            disabled={busy}
            aria-expanded={adding}
            onClick={() => setAdding(value => !value)}
          >
            {!adding && (
              <Plus
                aria-hidden="true"
                className="mr-1 h-4 w-4"
              />
            )}

            {adding
              ? "Voir ma liste"
              : "Ajouter une carte"}
          </Button>
        )}
      </div>

      {query.isError ? (
        <div className="space-y-2 py-3 text-center">
          <p role="alert" className="text-sm text-muted-foreground">
            Ta liste d'envies est momentanément indisponible.
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.isFetching || busy}
            onClick={() => void query.refetch()}
          >
            Réessayer
          </Button>
        </div>
      ) : !query.data ? (
        <p role="status" className="py-4 text-center text-sm text-muted-foreground">
          Chargement de ta liste d'envies...
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              {query.data.length} carte(s) recherchée(s)
            </p>

            {busy && (
              <p role="status" className="text-xs text-muted-foreground">
                Enregistrement...
              </p>
            )}
          </div>

          {adding && (
            <p className="text-xs text-muted-foreground">
              Sélectionne les cartes que tu souhaites obtenir.
              Chaque ajout est enregistré automatiquement.
            </p>
          )}

          <WishlistCardList
            key={adding ? "add" : "remove"}
            catalog={catalog}
            cardIds={query.data}
            mode={adding ? "add" : "remove"}
            busy={busy}
            onChange={(cardId, wanted) => {
              void changeCard(cardId, wanted);
            }}
          />
        </>
      )}
    </section>
  );
}