import { readBeta2GameState } from "./game-state.beta2";
import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { parseOnlineGameState, type GameState } from "./game";
import { playZenkaiSound } from "./sfx";
import { formatBeta2ClaimFeedback } from "./mission-rewards.beta2";

const amount = z.number().int().nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const missionSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  target: amount,
  progress: amount,
  reward: amount,
  xp: amount,
  claimed: z.boolean(),
  daily: z.boolean(),
});

export async function readBeta2Missions(context?: { queryKey: readonly unknown[]; client: QueryClient }) {
  const client = getBeta2Client();

  const [game, achievements] = await Promise.all([
    typeof context?.queryKey[1] === "string" ? readBeta2GameState(context.queryKey[1], context.client.getQueryState(context.queryKey)?.data === undefined) : client.rpc("game_state"),
    client.rpc("achievement_state"),
  ]);

  if (game.error) throw game.error;
  if (achievements.error) throw achievements.error;

  return combineBeta2Missions(parseOnlineGameState(game.data), achievements.data);
}

export async function readBeta2Achievements(userId: string) {
  const client = getBeta2Client();
  const session = await client.auth.getSession();
  if (session.error) throw session.error;
  if (session.data.session?.user.id !== userId) {
    throw new Error("Session Beta2 invalide.");
  }
  const { data, error } = await client.rpc("achievement_state");
  if (error) throw error;
  return z.array(missionSchema).parse(data);
}

export function combineBeta2Missions(game: GameState, achievements: unknown) {
  const raw = game;

  const dailyMissions = z.array(missionSchema)
    .parse(raw["daily_missions"]);

  const successes = z.array(missionSchema)
    .parse(achievements);

  const login = z.record(z.string(), z.unknown())
    .parse(raw["daily_login"]);

  const missions = [...dailyMissions, ...successes];

  if (new Set(missions.map(m => m.id)).size !== missions.length) {
    throw new Error("Missions dupliquees.");
  }

  return {
    game,
    missions,
    login,
    ready: missions.filter(
      m => !m.claimed && m.progress >= m.target
    ).length,
  };
}

export async function claimBeta2Mission(id: string) {
  const { data, error } = await getBeta2Client()
    .rpc("claim_mission", { _mission: id });

  if (error) throw error;
  const feedback = formatBeta2ClaimFeedback("mission", data, id);
  if (feedback.tone === "success") playZenkaiSound("coin");
  return feedback;
}

export async function claimAllBeta2Missions() {
  const { data, error } = await getBeta2Client()
    .rpc("claim_all_missions");

  if (error) throw error;
  const feedback = formatBeta2ClaimFeedback("all", data);
  if (feedback.tone === "success") playZenkaiSound("coin");
  return feedback;
}

export async function claimBeta2DailyLogin() {
  const { data, error } = await getBeta2Client()
    .rpc("claim_daily_login");

  if (error) throw error;
  const feedback = formatBeta2ClaimFeedback("login", data);
  if (feedback.tone === "success") playZenkaiSound("coin");
  return feedback;
}
