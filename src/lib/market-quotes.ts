import { isEventExclusiveCardId } from "./event-card-policy";
import { isTranscendanceCatalogCard, type Card } from "./cards";
import { useQuery } from "@tanstack/react-query";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let bourseClient: SupabaseClient | undefined;

export function getBourseClient(): SupabaseClient {
  if (bourseClient) return bourseClient;

  const beta2 = import.meta.env.MODE === "beta2";

  const url = beta2
    ? import.meta.env["VITE_SUPABASE_URL"]
    : import.meta.env["VITE_BOURSE_SUPABASE_URL"];

  const key = beta2
    ? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
    : import.meta.env["VITE_BOURSE_SUPABASE_KEY"];

  if (
    beta2 &&
    url !== "https://bhrmgwfwvnlhzztyihbl.supabase.co"
  ) {
    throw new Error("Destination Bourse Beta2 incorrecte.");
  }

  if (!url || !key || !key.startsWith("sb_publishable_")) {
    throw new Error("Configuration Bourse manquante ou invalide.");
  }

  bourseClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: beta2
        ? "zenkai-beta2-bourse-readonly"
        : "zenkai-bourse-readonly",
    },
    global: {
      fetch: (input, init) => {
        if (beta2) {
          const target = new URL(
            typeof input === "string"
              ? input
              : input instanceof URL
                ? input.href
                : input.url
          );

          if (target.origin !== url) {
            throw new Error("Destination Bourse interdite.");
          }
        }

        const headers = new Headers(
          input instanceof Request ? input.headers : undefined
        );

        new Headers(init?.headers).forEach(
          (value, name) => headers.set(name, value)
        );

        if (headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }

        headers.set("apikey", key);

        return fetch(input, {
          ...init,
          headers,
          ...(beta2 ? { redirect: "error" as const } : {}),
        });
      },
    },
  });

  return bourseClient;
}

export type Quote = {
  card_id: string;
  form: string;
  current_price: number;
  previous_price: number;
  unique_owners: number;
  circulating_copies: number;
  calculated_at: string;
  reference: {
    name: string;
    rarity: string;
    reference_price: number;
  };
};

async function loadQuotes(): Promise<Quote[]> {
  // Les nouvelles tables ne figurent pas encore
  // dans les types Supabase generes.
  const client = getBourseClient();
  const quotes: Quote[] = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await client
      .from("market_card_prices")
      .select(
        "card_id,form,current_price,previous_price," +
        "unique_owners,circulating_copies,calculated_at," +
        "reference:market_card_references!inner(" +
        "name,rarity,reference_price)"
      )
      .order("card_id", { ascending: true })
      .order("form", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    const rows = (data ?? []) as unknown as Quote[];

    if (!rows.length) break;

    quotes.push(...rows.filter(
      row => !isEventExclusiveCardId(row.card_id)
    ));
    offset += rows.length;
  }

  return quotes;
}



export const marketQuotesOptions = {
  queryKey: ["zenkai-market-quotes"] as const,
  queryFn: loadQuotes,
  staleTime: 300_000,
  gcTime: 1_800_000,
  refetchOnWindowFocus: false,
};

export function useMarketQuotes() {
  return useQuery(marketQuotesOptions);
}

function indexQuotes(quotes: Quote[]) {
  return new Map(
    quotes
      .filter(q => !isEventExclusiveCardId(q.card_id))
      .map(q => [q.card_id + ":" + q.form, q])
  );
}

export function useMarketQuoteIndex() {
  return useQuery({
    ...marketQuotesOptions,
    select: indexQuotes,
  });
}

export function marketQuoteKey(
  card: Card,
  transcended = false,
  exclusive = false,
): string {
  const form =
    exclusive || isTranscendanceCatalogCard(card)
      ? "exclusive"
      : transcended
        ? "awakened"
        : "base";

  return card.id + ":" + form;
}
