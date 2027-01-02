import { useMemo, useRef, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { z } from "zod";

const FAVORITES_KEY = "zenkai:favorite-cards";
const FAVORITES_UPDATED = "zenkai:favorite-cards-updated";

function snapshot() {
  return window.localStorage.getItem(FAVORITES_KEY);
}

function parseFavorites(raw: string | null): string[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === "string")) {
    throw new Error("Liste de cartes favorites invalide.");
  }
  return parsed;
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === FAVORITES_KEY || event.key === null) onChange();
  };
  window.addEventListener(FAVORITES_UPDATED, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(FAVORITES_UPDATED, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function readFavoriteCardIds(): string[] {
  return parseFavorites(snapshot());
}

function useLocalFavoriteCards() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const favoriteCardIds = useMemo(() => parseFavorites(raw), [raw]);

  function toggleFavorite(cardId: string) {
    const current = parseFavorites(snapshot());
    const added = !current.includes(cardId);
    const next = added ? [...current, cardId] : current.filter((id) => id !== cardId);
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FAVORITES_UPDATED));
    return added;
  }

  return { favoriteCardIds, toggleFavorite, error: false };
}

const favoritesSchema = z.union([
  z.array(z.string()),
  z.array(z.object({ card_id: z.string() })).transform(rows => rows.map(row => row.card_id)),
  z.object({card_ids: z.array(z.string())}).transform(row => row.card_ids),
]);

const EMPTY_FAVORITES: string[] = [];

function useOnlineFavoriteCards() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const qc = useQueryClient();
  const lock = useRef(false);
  const key = ["beta2-favorites", userId];
  const query = useQuery({ queryKey: key, enabled: !!userId, queryFn: async () => {
    const { data, error } = await getBeta2Client().rpc("list_card_favorites");
    if (error) throw error;
    return [...new Set(favoritesSchema.parse(data))];
  }, staleTime: 15000 });
  async function toggleFavorite(cardId: string) {
    if (!userId || !query.data || query.isError || lock.current) throw new Error("Favoris indisponibles.");
    lock.current = true;
    try {
      const client = getBeta2Client();
      const current = await client.auth.getSession();
      if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
      const added = !query.data.includes(cardId);
      const { error } = await client.rpc("set_card_favorite", { _card_id: cardId, _favorite: added });
      if (error) throw error;
      qc.setQueryData<string[]>(key, previous => added ? [...new Set([...(previous ?? []), cardId])] : (previous ?? []).filter(id => id !== cardId));
      await Promise.all([
        qc.invalidateQueries({ queryKey: key }),
        qc.invalidateQueries({ queryKey: ["beta2-renaissance-quote-v4", userId] }),
        qc.invalidateQueries({ queryKey: ["beta2-renaissance-quote-v5", userId] }),
      ]);
      return added;
    } finally { lock.current = false; }
  }
  return { favoriteCardIds: query.data ?? EMPTY_FAVORITES, toggleFavorite, error: query.isError };
}

export const useFavoriteCards = import.meta.env.MODE === "beta2" ? useOnlineFavoriteCards : useLocalFavoriteCards;
