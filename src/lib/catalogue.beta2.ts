import { isEventExclusiveCardId } from "./event-card-policy";
import {
  isTranscendanceCatalogCard,
  type Card,
} from "./cards";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";

async function cataloguePage(cursor?: string) {
  let query = getBeta2Client()
    .from("cards")
    .select("id,active,draw_packs,is_custom_transcendance,is_transcendance,rarity,name,title,description,sort_order,category,series,role,image_url,image_position,image_scale,quote,voice_audio_url,subtitle_text,popularity,pack_ids,transcendance_series_number")
    .eq("active", true)
    .order("id", { ascending: true })
    .limit(1000);

  if (cursor) query = query.gt("id", cursor);

  return await query;
}

export type Beta2CatalogueRow = NonNullable<
  Awaited<ReturnType<typeof cataloguePage>>["data"]
>[number];

export async function readBeta2Catalogue() {
  const rows: Beta2CatalogueRow[] = [];
  const ids = new Set<string>();
  let cursor: string | undefined;

  while (true) {
    const { data, error } = await cataloguePage(cursor);
    if (error) throw error;
    if (!data?.length) break;

    for (const card of data) {
      if (ids.has(card.id)) {
        throw new Error("Doublon dans le catalogue Beta2.");
      }

      ids.add(card.id);
      rows.push(card);
    }

    const next = data.at(-1)?.id;

    if (!next || next === cursor) {
      throw new Error("Pagination du catalogue invalide.");
    }

    cursor = next;

  }

  if (!rows.length) {
    throw new Error("Catalogue Beta2 vide.");
  }

  return rows;
}


/** Adaptateur du catalogue officiel vers les composants existants. */
export function mapBeta2Card(row: Beta2CatalogueRow): Card {
  if (
    !Array.isArray(row.draw_packs) ||
    !row.draw_packs.every(pack => typeof pack === "string")
  ) {
    throw new Error(
      "Disponibilite de carte invalide : " + row.id
    );
  }

  const eligible =
    row.active &&
    !isEventExclusiveCardId(row.id.toLowerCase()) &&
    (
      row.is_custom_transcendance ||
      (
        !row.is_transcendance &&
        row.rarity !== "transcendance"
      )
    );

  const drawPacks = eligible
    ? row.draw_packs.filter(pack =>
        row.is_custom_transcendance
          ? pack !== "duo"
          : row.rarity !== "duo" || pack === "duo"
      )
    : [];

  const card: Card = {
    beta2Draw: {
      packs: drawPacks,
      customTranscendance: row.is_custom_transcendance,
    },
    id: row.id,
    name: row.name,
    title: row.title,
    description: row.description,
    rarity: row.rarity === "transcendance"
      ? "mythique"
      : row.rarity,
    sort_order: row.sort_order,
    category: row.category as NonNullable<Card["category"]> | null,
    series: row.series,
    role: row.role as NonNullable<Card["role"]> | null,
    image_url: row.image_url,
    ...(row.image_position != null
      ? { image_position: row.image_position } : {}),
    ...(row.image_scale != null
      ? { image_scale: row.image_scale } : {}),
    quote: row.quote,
    voiceAudioUrl: row.voice_audio_url,
    subtitleText: row.subtitle_text,
    popularity: row.popularity,
    pack_ids: (row.pack_ids ?? []) as NonNullable<Card["pack_ids"]>,
    ...(row.transcendance_series_number != null
      ? { transcendance_series_number: row.transcendance_series_number }
      : {}),
  };

  const exclusive =
    row.rarity === "transcendance" ||
    row.is_transcendance ||
    row.is_custom_transcendance;

  if (isTranscendanceCatalogCard(card) !== exclusive) {
    throw new Error(
      "Forme de carte incompatible : " + row.id
    );
  }

  return card;
}

export async function readBeta2Cards(): Promise<Card[]> {
  const rows = await readBeta2Catalogue();

  return rows.map(mapBeta2Card).sort(
    (a, b) => a.sort_order - b.sort_order
      || a.id.localeCompare(b.id)
  );
}
