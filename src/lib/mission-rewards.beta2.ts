import { z } from "zod";

// Valeurs de zenkai_private.daily_login_rewards() verifiees en production
// le 16/12/2026. Affichage uniquement : le serveur reste seul attributaire.
export const BETA2_DAILY_LOGIN_REWARDS = [
  { zen: 100, xp: 50 },
  { zen: 150, xp: 75 },
  { zen: 200, xp: 100 },
  { zen: 250, xp: 125 },
  { zen: 350, xp: 150 },
  { zen: 500, xp: 200 },
  { zen: 1000, xp: 400 },
] as const;

export type Beta2ClaimFeedback = { tone: "success" | "info"; message: string };
const amount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const reward = z.object({ zen: amount, xp: amount });
const loginReceipt = reward.extend({ day: z.number().int().min(1).max(7) });
const missionReceipt = reward.extend({ mission: z.string().min(1) });
const allReceipt = reward.extend({ count: amount, quest_zen: amount });
const gain = (zen: number, xp: number) => `+${zen.toLocaleString("fr-FR")} Zen · +${xp.toLocaleString("fr-FR")} XP`;
const confirmed = (message: string): Beta2ClaimFeedback => ({ tone: "success", message });
const unavailable = (): Beta2ClaimFeedback => ({
  tone: "info", message: "Réclamation traitée par le serveur. Détail des gains indisponible : vérifie ta progression.",
});

// Ne jamais transformer une RPC reussie en echec a cause d'un recu inattendu.
// Ne pas deduire les gains du solde ni de l'ancien cache des missions.
export function formatBeta2ClaimFeedback(kind: "login" | "mission" | "all", value: unknown, missionId?: string): Beta2ClaimFeedback {
  if (kind === "login") {
    const result = loginReceipt.safeParse(value);
    if (!result.success) return unavailable();
    const { day, zen, xp } = result.data;
    return confirmed(`Bonus Jour ${day} réclamé : ${gain(zen, xp)}`);
  }
  if (kind === "mission") {
    const result = missionReceipt.safeParse(value);
    if (!result.success || result.data.mission !== missionId) return unavailable();
    return confirmed(`Récompense réclamée : ${gain(result.data.zen, result.data.xp)}`);
  }
  const result = allReceipt.safeParse(value);
  if (!result.success) return unavailable();
  const { count, zen, quest_zen, xp } = result.data;
  if (count === 0) {
    return zen === 0 && quest_zen === 0 && xp === 0
      ? { tone: "info", message: "Aucune nouvelle mission à réclamer." }
      : unavailable();
  }
  const extra = zen !== quest_zen ? ` (dont ${quest_zen.toLocaleString("fr-FR")} Zen de missions)` : "";
  return confirmed(`${count} mission${count === 1 ? "" : "s"} réclamée${count === 1 ? "" : "s"} : ${gain(zen, xp)}${extra}`);
}
