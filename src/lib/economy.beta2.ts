import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import type { Database } from "@/integrations/supabase/types.beta2";

type Functions = Database["public"]["Functions"];

export type Beta2OpeningArgs = Functions["open_boosters_ghost_ready"]["Args"];
export type Beta2RecycleArgs = Functions["recycle_copies"]["Args"];

export async function openBeta2Boosters(args: Beta2OpeningArgs, mangaReady = false, mangaChapters = false, mangaSlots = false, mangaAwakening = false, mangaApotheose = false, mangaEternite = false) {
  if (mangaEternite && !mangaApotheose) throw new Error("Version Eternite invalide.");
  if (mangaApotheose && (!mangaSlots || !mangaChapters || !mangaReady)) throw new Error("Version Apotheose invalide.");
  if (mangaAwakening && (!mangaSlots || !mangaReady || !mangaChapters || args._pack !== "zenkai" || args._reward != null || args._use_bonus)) {
    throw new Error("Version Manga Awakening invalide.");
  }
  if (mangaSlots && (!mangaReady || !mangaChapters)) {
    throw new Error("Version Manga invalide.");
  }
  if (![1, 5, 10].includes(args._count)) {
    throw new Error("Quantite de boosters invalide.");
  }

  if (!args._request_id) {
    throw new Error("Identifiant de transaction obligatoire.");
  }

  const { data, error } = await getBeta2Client()
    .rpc(mangaEternite ? "open_boosters_manga_awakening_v3" : mangaApotheose ? "open_boosters_manga_awakening_v2" : mangaAwakening ? "open_boosters_manga_awakening_v1" : mangaSlots ? "open_boosters_manga_slots_v1" : mangaChapters ? "open_boosters_manga_chapters_v1" : mangaReady ? "open_boosters_manga_ready" : "open_boosters_ghost_ready", args);

  if (error) throw error;
  if (data === null) throw new Error("Resultat du tirage indisponible.");

  return data;
}

export async function readBeta2RecycleQuote() {
  const { data, error } = await getBeta2Client()
    .rpc("recycle_quote");

  if (error) throw error;
  return data;
}

export async function recycleBeta2Copies(args: Beta2RecycleArgs) {
  const { data, error } = await getBeta2Client()
    .rpc("recycle_copies", args);

  if (error) throw error;
  return data;
}

export async function readBeta2BoosterShop() {
  const { data, error } = await getBeta2Client()
    .rpc("booster_shop_state");

  if (error) throw error;
  return data;
}
