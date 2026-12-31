import type { PulledCard } from "./cards";
import type { MangaIssue } from "./manga.beta2";
import type { MangaAwakeningEvent } from "./manga-awakening-receipt";

/** A presentation-only partition: never generate, copy or discard a reward. */
export function planMangaAwakening(cards: PulledCard[], manga: readonly MangaIssue[], events: readonly MangaAwakeningEvent[]) {
  if (!events.length) return null;
  const copies = new Map(cards.map(c => [c.userCardId, c]));
  const issues = new Map(manga.map(m => [m.issueId, m]));
  const usedCopies = new Set<string>(), usedIssues = new Set<string>();
  const mythiques: PulledCard[] = [], transcendances: PulledCard[] = [], finalManga: MangaIssue[] = [];
  if (copies.size !== cards.length || issues.size !== manga.length) throw new Error("Recu Awakening duplique.");
  for (const event of events) {
    const selected = event.classicCopyIds.map(id => {
      const c = copies.get(id);
      if (!c || usedCopies.has(id)) throw new Error("Garantie Awakening absente ou dupliquee.");
      usedCopies.add(id);
      return c;
    });
    const issue = issues.get(event.mangaIssueId);
    if (!issue || usedIssues.has(issue.issueId)) throw new Error("Manga Awakening absente ou dupliquee.");
    usedIssues.add(issue.issueId);
    mythiques.push(selected[0]!);
    transcendances.push(selected[1]!, selected[2]!);
    finalManga.push(issue);
  }
  // In a multi-event batch, reveal all mythics, all Transcendances, then Manga (rarest last).
  finalManga.sort((a,b) => b.card.supplyLimit - a.card.supplyLimit);
  return {
    ordinaryCards: cards.filter(c => !usedCopies.has(c.userCardId)),
    ordinaryManga: manga.filter(m => !usedIssues.has(m.issueId)),
    finalClassic: [...mythiques, ...transcendances], finalManga,
    summaryClassic: [...transcendances, ...mythiques],
    summaryManga: [...finalManga].sort((a,b) => a.card.supplyLimit - b.card.supplyLimit),
    copyIds: usedCopies, issueIds: usedIssues,
  };
}
export type MangaAwakeningPresentation = NonNullable<ReturnType<typeof planMangaAwakening>>;
