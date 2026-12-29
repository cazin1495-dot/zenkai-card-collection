import type { QueryClient } from "@tanstack/react-query";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

export async function readBeta2Profile(userId: string) {
  const { data, error } = await getBeta2Client()
    .from("profiles")
    .select("id, username, boosters_stored, stock_updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function collectionPage(userId: string, cursor?: string) {
  let query = getBeta2Client()
    .from("user_cards")
    .select("id, card_id, obtained_at, transcended, awaken_attempted")
    .eq("user_id", userId)
    .order("id", { ascending: true })
    .limit(1000);

  if (cursor) query = query.gt("id", cursor);

  return await query;
}

type CollectionRow = NonNullable<
  Awaited<ReturnType<typeof collectionPage>>["data"]
>[number];

export async function readBeta2Collection(userId: string) {
  const rows: CollectionRow[] = [];
  let cursor: string | undefined;

  while (true) {
    const { data, error } = await collectionPage(userId, cursor);
    if (error) throw error;
    if (!data?.length) break;

    rows.push(...data);

    const next = data.at(-1)?.id;
    if (!next || next === cursor) {
      throw new Error("Pagination de collection invalide.");
    }

    cursor = next;
  }

  return rows.sort((a, b) =>
    Date.parse(b.obtained_at) - Date.parse(a.obtained_at)
    || a.id.localeCompare(b.id)
  );
}

// Only merge into a recent, complete snapshot. Never extend its freshness.
export async function refreshBeta2CollectionAfterOpening(
  client: QueryClient, userId: string, copyIds: string[], isCurrentUser: () => boolean,
): Promise<void> {
  const key = ["collection", userId];
  const fallback = async () => {
    if (isCurrentUser()) await client.invalidateQueries({ queryKey: key, exact: true });
  };
  if (!isCurrentUser()) return;
  const snapshot = client.getQueryState<CollectionRow[]>(key);
  const ids = [...new Set(copyIds)];
  if (!snapshot?.data || snapshot.status !== "success" || snapshot.isInvalidated ||
      snapshot.fetchStatus !== "idle" || Date.now() - snapshot.dataUpdatedAt >= 60_000 ||
      !ids.length || ids.length > 55 || ids.some(id => !id)) {
    return fallback();
  }
  try {
    const { data, error } = await getBeta2Client().from("user_cards")
      .select("id, card_id, obtained_at, transcended, awaken_attempted")
      .eq("user_id", userId).in("id", ids);
    if (!isCurrentUser()) return;
    if (error || !data || data.length !== ids.length ||
        new Set(data.map(row => row.id)).size !== ids.length ||
        data.some(row => !ids.includes(row.id)) ||
        client.getQueryState(key) !== snapshot ||
        Date.now() - snapshot.dataUpdatedAt >= 60_000) {
      return fallback();
    }
    const merged = new Map(snapshot.data.map(row => [row.id, row]));
    for (const row of data) merged.set(row.id, row);
    client.setQueryData<CollectionRow[]>(key, [...merged.values()].sort((a, b) =>
      Date.parse(b.obtained_at) - Date.parse(a.obtained_at) || a.id.localeCompare(b.id)
    ), { updatedAt: snapshot.dataUpdatedAt });
  } catch {
    await fallback();
  }
}

export async function readBeta2Pity(userId: string) {
  const { data, error } = await getBeta2Client()
    .from("booster_pity")
    .select("counter")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data?.counter ?? 0;
}
