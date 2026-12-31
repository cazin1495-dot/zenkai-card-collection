import { isTranscendanceCatalogCard, type PulledCard } from "./cards";
import { isEveilManga } from "./manga-metadata";
import type { MangaIssue } from "./manga.beta2";

export type MangaAwakeningEvent = {
  boosterIndex: number;
  classicCopyIds: readonly [string, string, string];
  mangaIssueId: string;
};
type Request = { pack: string; count: number; reward: string | null; useBonus?: boolean; mangaAwakening?: boolean; mangaSlots?: boolean };
function invalid(): never { throw new Error("Recu Manga Awakening incoherent."); }
function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return invalid();
  return v as Record<string, unknown>;
}
function integer(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min || v > max) return invalid();
  return v;
}
// Only the authoritative receipt can trigger the event. Never infer it from rarity.
export function parseMangaAwakeningEvents(value: unknown, request: Request, rawCards: readonly unknown[], pulled: readonly PulledCard[], manga: readonly MangaIssue[], inSlots: boolean): MangaAwakeningEvent[] {
  if (value === undefined) return [];
  if (!request.mangaAwakening || !request.mangaSlots || !inSlots || request.pack !== "zenkai" || request.reward !== null || request.useBonus ||
      !Array.isArray(value) || !value.length || value.length > request.count || rawCards.length !== pulled.length) return invalid();
  const positions = new Map<string, PulledCard>();
  rawCards.forEach((v, i) => {
    const row = object(v);
    positions.set(`${row["booster_index"]}:${row["card_index"]}`, pulled[i]!);
  });
  const issues = new Map(manga.map(m => [m.issueId, m]));
  let previous = 0;
  return value.map(v => {
    const event = object(v);
    const b = integer(event["booster_index"], 1, request.count);
    if (b <= previous) return invalid();
    previous = b;
    const rewards = event["guaranteed"];
    if (!Array.isArray(rewards) || rewards.length !== 4) return invalid();
    const slots = new Set<number>();
    const take = (i: number, kind: "mythique" | "transcendance") => {
      const row = object(rewards[i]);
      const slot = integer(row["slot"], 1, 5);
      if (slots.has(slot) || row["kind"] !== kind) return invalid();
      slots.add(slot);
      const p = positions.get(`${b}:${slot}`);
      if (!p || p.card.id !== row["card_id"] || (kind === "transcendance"
        ? !p.customTranscendance || !isTranscendanceCatalogCard(p.card)
        : p.customTranscendance || isTranscendanceCatalogCard(p.card) || p.card.rarity !== "mythique")) return invalid();
      return p;
    };
    const m = take(0, "mythique"), t1 = take(1, "transcendance"), t2 = take(2, "transcendance");
    if (t1.card.id === t2.card.id) return invalid();
    const row = object(rewards[3]);
    const slot = integer(row["slot"], 1, 5);
    if (slots.has(slot) || positions.has(`${b}:${slot}`) || row["kind"] !== "manga" || row["booster_index"] !== b || typeof row["issue_id"] !== "string") return invalid();
    const issue = issues.get(row["issue_id"]);
    if (!issue || issue.boosterIndex !== b || issue.card.id !== row["card_id"] || issue.serial !== row["serial"] ||
        issue.card.supplyLimit !== row["supply_limit"] || ![10,30].includes(issue.card.supplyLimit) ||
        row["chapter"] !== (isEveilManga(issue.card.id) ? "eveil" : "ascension")) return invalid();
    return { boosterIndex: b, classicCopyIds: [m.userCardId, t1.userCardId, t2.userCardId], mangaIssueId: issue.issueId };
  });
}
