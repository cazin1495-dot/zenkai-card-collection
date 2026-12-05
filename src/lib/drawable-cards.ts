import { isEventExclusiveCardId } from "./event-card-policy";
import type { Card } from "./cards";

/**
 * Historical duplicate cards excluded from future draws.
 * Their identifiers and collection entries are preserved.
 */
export const RETIRED_DRAW_CARD_IDS: ReadonlySet<string> = new Set([
  "al-600",
  "al-614",
  "al-1088",
  "al-4730",
  "al-575",
  "al-3892",
  "al-75636",
  "al-74033",
  "al-73679",
  "al-77417",
  "al-67331",
  "al-89508",
  "al-77415",
  "al-73673",
  "al-4057",
  "al-36821",
  "al-45975",
  "al-53563",
  "al-22254",
  "al-21331",
  "al-22251",
  "al-42804",
  "al-149830",
  "al-22255",
  "al-42809",
  "al-22252",
  "al-42808",
  "al-42807",
  "al-720",
  "al-8617",
  "al-1424",
  "al-2450",
  "al-2449",
  "al-2089",
  "pcf-tuxedo",
  "al-88428",
  "al-27957",
  "al-210154",
  "al-4875",
  "al-725",
  "al-5832",
  "al-127427",
  "al-121529",
  "al-127425",
  "al-8295",
  "al-62485",
  "al-62501",
  "al-62479",
  "al-162723",
  "al-36807",
  "al-31771",
  "al-31772",
  "al-946",
]);

/** Draw eligibility, independent of collection filtering. */
export function isDrawableCard(card: Pick<Card, "id">): boolean {
  return !isEventExclusiveCardId(card.id) && !RETIRED_DRAW_CARD_IDS.has(card.id);
}
