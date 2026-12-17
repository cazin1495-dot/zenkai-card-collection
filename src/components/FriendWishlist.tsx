import { useQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WishlistCardList } from "@/components/WishlistCardList";
import { friendWishlistQuery } from "@/lib/wishlist.beta2";
import type { Card } from "@/lib/cards";

type Props = {
  viewerId: string;
  friendId: string;
  catalog: readonly Card[];
};

export function FriendWishlist({
  viewerId,
  friendId,
  catalog,
}: Props) {
  const query = useQuery(
    friendWishlistQuery(viewerId, friendId)
  );

  return (
    <section
      aria-label="Liste d'envies de ton ami"
      className="space-y-4 rounded-xl border bg-card p-4"
    >
      <div>
        <h3 className="flex items-center gap-2 text-base font-bold">
          <Heart
            aria-hidden="true"
            className="h-5 w-5 text-primary"
          />
          Liste d'envies
        </h3>

        <p className="mt-1 text-xs text-muted-foreground">
          Découvre les cartes recherchées par ton ami.
        </p>
      </div>

      {query.isError ? (
        <div className="space-y-2 py-3 text-center">
          <p
            role="alert"
            className="text-sm text-muted-foreground"
          >
            Cette liste d'envies est indisponible.
            Vérifie que vous êtes toujours amis.
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Réessayer
          </Button>
        </div>
      ) : !query.data ? (
        <p
          role="status"
          className="py-4 text-center text-sm text-muted-foreground"
        >
          Chargement de la liste d'envies...
        </p>
      ) : (
        <>
          <p className="text-sm font-semibold">
            {query.data.length} carte(s) recherchée(s)
          </p>

          <WishlistCardList
            key={`${viewerId}:${friendId}`}
            catalog={catalog}
            cardIds={query.data}
            mode="view"
          />
        </>
      )}
    </section>
  );
}