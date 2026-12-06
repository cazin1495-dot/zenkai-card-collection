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
    .limit(500);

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
    if (data.length < 500) break;
  }

  return rows.sort((a, b) =>
    Date.parse(b.obtained_at) - Date.parse(a.obtained_at)
    || a.id.localeCompare(b.id)
  );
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
