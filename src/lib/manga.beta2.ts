import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { mangaChaptersEnabled, mangaApotheoseEnabled, mangaEterniteEnabled } from "./manga-chapters-gate";
import { mangaChapterOf, mangaImage, mangaMetadata, type MangaMetadata } from "./manga-metadata";

export const MANGA_XP = 15_000;
const ordinaryPacks = ["shonen", "seinen", "shojo", "sport", "protagoniste", "antagoniste"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type MangaIssue = {
  issueId: string;
  card: MangaMetadata;
  serial: number;
  boosterIndex: number;
};
export type MangaCatalogueCard = { card: MangaMetadata; issued: number; serial: number | null; packs: string[] };
export type MangaChapter = { enabled: boolean; rank: number; cards: MangaCatalogueCard[] };
export type MangaCatalogue = MangaChapter & { eveil?: MangaChapter; apotheose?: MangaChapter; eternite?: MangaChapter };
type MangaRequest = { pack: string; count: number; reward: string | null; useBonus?: boolean; mangaReady?: boolean; mangaChapters?: boolean; mangaApotheose?: boolean; mangaEternite?: boolean };

function invalid(): never { throw new Error("Recu ou catalogue Ascension Manga invalide."); }
function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return invalid();
  return v as Record<string, unknown>;
}
function integer(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min || v > max) return invalid();
  return v;
}
function metadata(v: unknown, supplyLimit: unknown): MangaMetadata {
  if (typeof v !== "string") return invalid();
  const card = mangaMetadata(v);
  if (!card || card.supplyLimit !== supplyLimit) return invalid();
  return card;
}
export function eligibleMangaRequest(r: MangaRequest): boolean {
  return (ordinaryPacks.includes(r.pack) || r.pack === "zenkai") &&
    (!r.useBonus || (r.pack !== "zenkai" && r.reward === null)) &&
    (r.reward === null || (r.reward === "classique" && r.pack === "shonen" && !r.useBonus));
}
// Display-only probability, expressed in percent per eligible booster.
export function mangaPackRate(data: MangaCatalogue | undefined, pack: string): number | null {
  if (!data || !eligibleMangaRequest({ pack, count: 1, reward: null })) return null;
  const compatible = data.cards.filter(({ packs }) => pack === "zenkai" || packs.includes(pack));
  if (!compatible.length) return null;
  if (!data.enabled || data.rank === 0 || !compatible.some(
    ({ card, serial, issued }) => serial === null && issued < card.supplyLimit,
  )) return 0;
  return data.rank / (pack === "zenkai" ? 50 : 100);
}

export function mangaEveilPackRate(data: MangaCatalogue | undefined, pack: string): number | null {
  const chapter = data?.eveil;
  if (!chapter) return null;
  return mangaPackRate({...chapter, rank: Math.max(0, chapter.rank - 1)}, pack);
}
export function allMangaCards(data: MangaCatalogue | undefined): MangaCatalogueCard[] {
  return data ? [...data.cards, ...(data.eveil?.cards ?? []), ...(data.apotheose?.cards ?? []), ...(data.eternite?.cards ?? [])] : [];
}

function parseChapterReceipt(rows: unknown, xp: unknown, request: MangaRequest, classicIds: ReadonlySet<string>, chapter: "ascension" | "eveil" | "apotheose" | "eternite") {
  if (!Array.isArray(rows) || rows.length > request.count || xp !== rows.length * MANGA_XP ||
      (rows.length > 0 && !eligibleMangaRequest(request))) return invalid();
  const seenCards = new Set<string>();
  const seenIssues = new Set<string>();
  let lastBooster = 0;
  const mangaCards: MangaIssue[] = rows.map(value => {
    const row = object(value);
    const card = metadata(row["card_id"], row["supply_limit"]);
    if (mangaChapterOf(card.id) !== chapter) return invalid();
    const issueId = row["issue_id"];
    const serial = integer(row["serial"], 1, card.supplyLimit);
    const boosterIndex = integer(row["booster_index"], 1, request.count);
    if (typeof issueId !== "string" || !uuid.test(issueId) || seenIssues.has(issueId) ||
      classicIds.has(issueId) || seenCards.has(card.id) || boosterIndex <= lastBooster) return invalid();
    seenCards.add(card.id);
    seenIssues.add(issueId);
    lastBooster = boosterIndex;
    return { issueId, card, serial, boosterIndex };
  });
  return { mangaCards, mangaDiscoveryXp: rows.length * MANGA_XP };
}

export function parseMangaReceipt(value: unknown, request: MangaRequest, classicIds: ReadonlySet<string> = new Set()) {
  const result = object(value);
  const rows = result["manga_cards"], xp = result["manga_discovery_xp"];
  const eveilRows = result["manga_eveil_cards"], eveilXp = result["manga_eveil_discovery_xp"];
  const apRows = result["manga_apotheose_cards"], apXp = result["manga_apotheose_discovery_xp"];
  const etRows = result["manga_eternite_cards"], etXp = result["manga_eternite_discovery_xp"];
  if (!request.mangaEternite && (etRows !== undefined || etXp !== undefined)) return invalid();
  if (request.mangaEternite && !request.mangaApotheose) return invalid();
  if (!request.mangaApotheose && (apRows !== undefined || apXp !== undefined)) return invalid();
  if (request.mangaApotheose && !request.mangaChapters) return invalid();
  if (request.mangaChapters && !request.mangaReady) return invalid();
  if (!request.mangaChapters && (eveilRows !== undefined || eveilXp !== undefined)) return invalid();
  if (!request.mangaReady) {
    if (rows !== undefined || xp !== undefined) return invalid();
    return { mangaCards: [] as MangaIssue[], mangaDiscoveryXp: 0 };
  }
  const ascension = parseChapterReceipt(rows, xp, request, classicIds, "ascension");
  if (!request.mangaChapters) return ascension;
  const seen = new Set([...classicIds, ...ascension.mangaCards.map(c => c.issueId)]);
  const eveil = parseChapterReceipt(eveilRows, eveilXp, request, seen, "eveil");
  const ap = request.mangaApotheose ? parseChapterReceipt(apRows, apXp, request, new Set([...seen, ...eveil.mangaCards.map(c => c.issueId)]), "apotheose") : { mangaCards: [], mangaDiscoveryXp: 0 };
  const et = request.mangaEternite ? parseChapterReceipt(etRows, etXp, request, new Set([...seen, ...eveil.mangaCards.map(c => c.issueId), ...ap.mangaCards.map(c => c.issueId)]), "eternite") : { mangaCards: [], mangaDiscoveryXp: 0 };
  return { mangaCards: [...ascension.mangaCards, ...eveil.mangaCards, ...ap.mangaCards, ...et.mangaCards], mangaDiscoveryXp: ascension.mangaDiscoveryXp + eveil.mangaDiscoveryXp + ap.mangaDiscoveryXp + et.mangaDiscoveryXp };
}

function parseChapterCatalogue(value: unknown, chapter: "ascension" | "eveil" | "apotheose" | "eternite"): MangaChapter {
  const result = object(value);
  const enabled = result["enabled"];
  const rank = integer(result["rank"], 0, 5);
  const rows = result["cards"];
  if (typeof enabled !== "boolean" || !Array.isArray(rows) || rows.length > 20) return invalid();
  let lastPosition = 0;
  const cards = rows.map(value => {
    const row = object(value);
    const card = metadata(row["card_id"], row["supply_limit"]);
    if (mangaChapterOf(card.id) !== chapter) return invalid();
    const issued = integer(row["issued"], 0, card.supplyLimit);
    const serial = row["serial"] === null ? null : integer(row["serial"], 1, issued);
    const packs = row["packs"];
    if (row["position"] !== card.position || card.position <= lastPosition ||
      row["name"] !== card.name || row["series"] !== card.series || row["subtitle"] !== card.subtitle ||
      row["image_path"] !== mangaImage(card.id) || (serial !== null && rank < (chapter === "eternite" ? 4 : chapter === "apotheose" ? 3 : chapter === "eveil" ? 2 : 1)) ||
      !Array.isArray(packs) || packs.length === 0 || packs.length > ordinaryPacks.length ||
      packs.some(p => typeof p !== "string" || !ordinaryPacks.includes(p)) || new Set(packs).size !== packs.length) return invalid();
    lastPosition = card.position;
    return { card, issued, serial, packs: packs as string[] };
  });
  return { enabled, rank, cards };
}
export function parseMangaCatalogue(value: unknown, chapters = false, apotheoseEnabled = false, eterniteEnabled = false): MangaCatalogue {
  const result = object(value);
  const ascension = parseChapterCatalogue(result, "ascension");
  if (!eterniteEnabled && result["eternite"] !== undefined) return invalid();
  if (eterniteEnabled && !apotheoseEnabled) return invalid();
  if (!apotheoseEnabled && result["apotheose"] !== undefined) return invalid();
  if (apotheoseEnabled && !chapters) return invalid();
  if (!chapters) {
    if (result["eveil"] !== undefined) return invalid();
    return ascension;
  }
  const eveil = parseChapterCatalogue(result["eveil"], "eveil");
  if (eveil.rank !== ascension.rank) return invalid();
  if (!apotheoseEnabled) return {...ascension, eveil};
  const apotheose = parseChapterCatalogue(result["apotheose"], "apotheose");
  if (apotheose.rank !== ascension.rank) return invalid();
  if (!eterniteEnabled) return {...ascension, eveil, apotheose};
  const eternite = parseChapterCatalogue(result["eternite"], "eternite");
  if (eternite.rank !== ascension.rank) return invalid();
  return {...ascension, eveil, apotheose, eternite};
}
export const mangaCatalogueKey = (userId: string) => ["beta2-manga", userId] as const;
export async function readMangaCatalogue(userId: string) {
  const client = getBeta2Client();
  async function checkSession() {
    const { data, error } = await client.auth.getSession();
    if (error || data.session?.user.id !== userId) throw new Error("Session Manga indisponible.");
  }
  await checkSession();
  const { data, error } = await client.rpc(mangaEterniteEnabled ? "manga_catalogue_chapters_v3" : mangaApotheoseEnabled ? "manga_catalogue_chapters_v2" : mangaChaptersEnabled ? "manga_catalogue_chapters_v1" : "manga_catalogue_v6");
  if (error) throw error;
  await checkSession();
  return parseMangaCatalogue(data, mangaChaptersEnabled, mangaApotheoseEnabled, mangaEterniteEnabled);
}
