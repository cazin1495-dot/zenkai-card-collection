import { notifyFavoriteListings } from "@/lib/favorite-market-alerts";
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { notificationScope } from "@/lib/notifications";
import { notifyGameSuccess, notifyGameInfo } from "@/lib/game-notify";
import { DEMON_SLAYER_MYTHIC_CARDS } from "@/lib/cards";
import { getGuestState } from "@/lib/guest-collection";
import { ensureGuestAuctions, getGuestMarket } from "@/lib/guest-market";
import { settleGuestMarketWithQuotes } from "@/lib/market-settlement";
import { cardsQuery } from "@/lib/queries";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";

export function AuctionEffects() {
  const queryClient = useQueryClient();
  const { session, guest } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const cards = useQuery(cardsQuery);
  const catalog = useMemo(
    () =>
      cards.data || cards.isError
        ? [
            ...(cards.data ?? DEMON_SLAYER_MYTHIC_CARDS),
            ...CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard),
          ]
        : [],
    [cards.data, cards.isError],
  );

  useEffect(() => {
    let blocked = false;
    let favoriteAlertsFailed = false;
    const advance = () => {
      if (blocked) return;
      try {
        if (getGuestState().market === undefined) return;
        const now = Date.now();
        const market = getGuestMarket();
        if (
          market.listings.some(
            (item) =>
              (item.endAt !== null && now >= item.endAt) ||
              (item.rivalAt !== null && now >= item.rivalAt) ||
              item.rarity === "transcendance" || (item.seller === "guest" && item.npcAt !== null && now >= item.npcAt),
          )
        ) {
          settleGuestMarketWithQuotes(queryClient, now)?.forEach((message) =>
            message.includes(" a surenchéri sur ") ? notifyGameInfo(notificationsScope, "marche", message) : notifyGameSuccess(notificationsScope, "marche", message),
          );
        }
        if (catalog.length) ensureGuestAuctions(catalog, now);
        if (notificationsScope) {
          try {
            notifyFavoriteListings(notificationsScope, getGuestMarket().listings, now);
            favoriteAlertsFailed = false;
          } catch {
            if (!favoriteAlertsFailed) toast.error("Suivi des favoris indisponible.");
            favoriteAlertsFailed = true;
          }
        }
      } catch (reason) {
        blocked = true;
        toast.error(reason instanceof Error ? reason.message : "Suivi des enchères impossible.");
      }
    };
    const retry = () => {
      blocked = false;
      advance();
    };
    advance();
    const timer = window.setInterval(advance, 1000);
    window.addEventListener("focus", retry);
    window.addEventListener("storage", retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", retry);
      window.removeEventListener("storage", retry);
    };
  }, [catalog, notificationsScope, queryClient]);
  return null;
}
