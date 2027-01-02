/**
 * Cartes exclusives liees a leur proprietaire.
 * Ajouter ici les futurs prefixes evenementiels.
 */
const EVENT_EXCLUSIVE_PREFIXES = [
  "noel-",
  "plage-",
] as const;

export function isEventExclusiveCardId(id: string): boolean {
  return id === "event-bonne-annee-2027" || EVENT_EXCLUSIVE_PREFIXES.some(
    prefix => id.startsWith(prefix)
  );
}
