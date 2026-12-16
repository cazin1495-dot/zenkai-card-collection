type Availability = {
  beta2: boolean; unavailable: boolean; free: number; bonus: number;
  zen: number | null; rewards?: Record<string, unknown>; price: number;
  count: number; category: string; useBonus: boolean;
};

export function openingAvailability(a: Availability): string | null {
  if (!a.beta2) return null;
  if (a.unavailable) return "Stock serveur indisponible. Actualise la page.";
  const reward = a.category.startsWith("local-reward:")
    ? a.category.slice("local-reward:".length)
    : a.category.startsWith("reward:") ? a.category.slice("reward:".length) : null;
  if (reward) return Number(a.rewards?.[reward] ?? 0) >= a.count ? null : "Stock de récompenses insuffisant.";
  if (a.useBonus) return a.bonus >= a.count ? null : "Stock de boosters bonus insuffisant.";
  if (a.price > 0) return a.zen !== null && a.zen >= a.price * a.count ? null : `Solde Zen insuffisant : ${a.price * a.count} Zen nécessaires.`;
  return a.free >= a.count ? null : `Stock de boosters gratuits insuffisant : ${a.free} disponibles.`;
}

export function openingDisabled(beta2: boolean, pending: boolean, issue: string | null): boolean {
  return beta2 && (pending || issue !== null);
}

export function matchesPendingOpening(pending: { pack: string; count: number; reward: string | null; useBonus?: boolean }, pack: string, count: number, reward: string | null, useBonus: boolean): boolean {
  return pending.pack === pack && pending.count === count && pending.reward === reward && !!pending.useBonus === useBonus;
}

export function openingFailureMessage(reason: unknown): string {
  const failure = reason && typeof reason === "object" ? reason as { code?: string; message?: string } : null;
  const messages = new Map([
    ["Stock de recompenses insuffisant", "Stock de récompenses insuffisant."],
    ["Solde Zen insuffisant", "Solde Zen insuffisant."],
    ["Stock bonus insuffisant", "Stock de boosters bonus insuffisant."],
    ["Stock de boosters insuffisant", "Stock de boosters gratuits insuffisant."],
  ]);
  if (failure?.code === "57014" || failure?.code === "55P03" || failure?.code === "40P01") {
    return "Serveur occupé, aucun sceau n'a été consommé. Réessaie dans quelques secondes.";
  }
  return (failure?.code === "P0001" && failure.message ? messages.get(failure.message) : undefined)
    ?? "Ouverture non confirmée. Reprends le tirage en attente si proposé, sans double débit.";
}
