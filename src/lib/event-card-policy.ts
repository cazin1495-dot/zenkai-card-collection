/**
 * Cartes exclusives liees a leur proprietaire.
 * Ajouter ici les futurs prefixes evenementiels.
 */
const EVENT_EXCLUSIVE_PREFIXES = [
  "noel-",
] as const;

export function isEventExclusiveCardId(id: string): boolean {
  return EVENT_EXCLUSIVE_PREFIXES.some(
    prefix => id.startsWith(prefix)
  );
}
