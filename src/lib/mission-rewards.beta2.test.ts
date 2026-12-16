import { describe, expect, it } from "vitest";
import { BETA2_DAILY_LOGIN_REWARDS, formatBeta2ClaimFeedback } from "./mission-rewards.beta2";

describe("Affichage des recompenses Beta2", () => {
  it("presente exactement les sept bonus serveur", () => {
    expect(BETA2_DAILY_LOGIN_REWARDS.map(r => [r.zen, r.xp])).toEqual([
      [100, 50], [150, 75], [200, 100], [250, 125], [350, 150], [500, 200], [1000, 400],
    ]);
  });
  it.each(BETA2_DAILY_LOGIN_REWARDS.map((r, i) => ({ day: i + 1, ...r })))("affiche le recu du jour $day", r => {
    expect(formatBeta2ClaimFeedback("login", r)).toEqual({ tone: "success", message: `Bonus Jour ${r.day} réclamé : +${r.zen.toLocaleString("fr-FR")} Zen · +${r.xp} XP` });
  });
  it("affiche les montants confirmes par le serveur pour une mission", () => {
    expect(formatBeta2ClaimFeedback("mission", { mission: "open3", zen: 150, xp: 60 }, "open3")).toEqual({ tone: "success", message: "Récompense réclamée : +150 Zen · +60 XP" });
  });
  it("affiche le total de la reclamation groupee", () => {
    expect(formatBeta2ClaimFeedback("all", { count: 3, zen: 625, quest_zen: 625, xp: 220 })).toEqual({ tone: "success", message: "3 missions réclamées : +625 Zen · +220 XP" });
  });
  it("distingue les Zen de mission du total credite", () => {
    expect(formatBeta2ClaimFeedback("all", { count: 1, zen: 250, quest_zen: 150, xp: 60 }).message).toBe("1 mission réclamée : +250 Zen · +60 XP (dont 150 Zen de missions)");
  });
  it("ne pretend pas avoir obtenu une recompense si aucune mission ne reste", () => {
    expect(formatBeta2ClaimFeedback("all", { count: 0, zen: 0, quest_zen: 0, xp: 0 })).toEqual({ tone: "info", message: "Aucune nouvelle mission à réclamer." });
  });
  it.each([null, {}, { day: 8, zen: 100, xp: 50 }, { day: 1, zen: -1, xp: 50 }, { day: 1, zen: "100", xp: 50 }])("ne fabrique pas de gains pour un recu invalide %j", value => {
    expect(formatBeta2ClaimFeedback("login", value).tone).toBe("info");
  });
  it("ne confond pas deux missions", () => {
    expect(formatBeta2ClaimFeedback("mission", { mission: "open10", zen: 350, xp: 100 }, "open3").tone).toBe("info");
  });
});
