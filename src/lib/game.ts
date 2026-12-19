import { readBeta2GameState } from "./game-state.beta2";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getPlayerXp, levelProgress } from "@/lib/level";
import { parseOnlineStockTiming, type OnlineStockTiming } from "@/lib/booster-stock.beta2";

export type GameState = { username: string; coins: number; xp: number; level: number; bonus_boosters: number; boosters_stored: number; stock_updated_at: string; reward_packs: Record<string, number>; cosmetics: Record<string, string | number | boolean | string[]>; mission_started_at: string; mission_opened: number; mission_recycled: number; mission_claims: string[]; stockTiming?: OnlineStockTiming; daily_missions?: unknown; daily_login?: unknown };

export function parseOnlineGameState(data: unknown): GameState {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("État du compte invalide.");
  const { username, coins, xp, level, bonus_boosters, boosters_stored, stock_updated_at,
    mission_started_at, mission_opened, mission_recycled, mission_claims, reward_packs, cosmetics: cosmeticData } = data as Record<string, unknown>;
  const number = (item: unknown): item is number => typeof item === "number" && Number.isSafeInteger(item) && item >= 0;
  const record = (item: unknown): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item);
  const rewards = (item: unknown): item is Record<string, number> => record(item) && Object.values(item).every(number);
  const cosmetics = (item: unknown): item is Record<string, string | number | boolean | string[]> => record(item) &&
    Object.entries(item).every(([key, entry]) =>
      typeof entry === "string" ||
      typeof entry === "number" ||
      typeof entry === "boolean" ||
      (key === "unlocked" &&
        Array.isArray(entry) &&
        entry.every(value => typeof value === "string"))
    );
  if (
    typeof username !== "string" || !number(coins) || !number(xp) ||
    !number(level) || level < 1 || !number(bonus_boosters) ||
    !number(boosters_stored) || typeof stock_updated_at !== "string" ||
    typeof mission_started_at !== "string" || !number(mission_opened) ||
    !number(mission_recycled) || !Array.isArray(mission_claims) ||
    !mission_claims.every((item: unknown) => typeof item === "string") ||
    !rewards(reward_packs) || !cosmetics(cosmeticData)
  ) throw new Error("État du compte invalide.");
  const stockTiming = parseOnlineStockTiming(data as Record<string, unknown>);
  return {
    ...(stockTiming ? { stockTiming } : {}),
    daily_missions: (data as Record<string, unknown>)['daily_missions'],
    daily_login: (data as Record<string, unknown>)['daily_login'],
    username, coins, xp, level, bonus_boosters, boosters_stored, stock_updated_at,
    mission_started_at, mission_opened, mission_recycled, mission_claims,
    reward_packs, cosmetics: cosmeticData,
  };
}

export const onlineMissionQuery = (userId: string) => queryOptions({
  queryKey: ["online-missions", userId],
  queryFn: async () => {
    const { data, error } = await (
      import.meta.env.MODE === "beta2"
        ? getBeta2Client().rpc("game_state")
        : supabase.rpc("game_state")
    );
    if (error) return null;
    return parseOnlineGameState(data);
  },
  staleTime: 2_000,
});

export const gameQuery = (userId: string) => queryOptions({
  queryKey: ["game", userId],
  queryFn: async ({ client }) => {
    const { data, error } = await (
      import.meta.env.MODE === "beta2"
        ? readBeta2GameState(userId, client.getQueryState(["game", userId])?.data === undefined)
        : supabase.rpc("game_state")
    );
    if (error) {
      if (import.meta.env.MODE === "beta2") throw error;
      return null;
    }
    const state = data as unknown as GameState;
    if (import.meta.env.MODE === "beta2") {
      return parseOnlineGameState(data);
    }

    const localXp = getPlayerXp();
    const prog = levelProgress(localXp);
    return {
      ...state,
      level: prog.level,
      xp: prog.progress,
      mission_opened: (() => { syncDailyMissionDay(); return Number(localStorage.getItem("zenkai_beta_opened") || "0"); })(),
      mission_recycled: Number(localStorage.getItem("zenkai_beta_recycled") || "0"),
      mission_claims: JSON.parse(localStorage.getItem("zenkai_beta_claims") || "[]"),
    };
  },
  staleTime: import.meta.env.MODE === "beta2" ? 30_000 : 2_000,
});


const DAILY_DAY_KEY = "zenkai_beta_daily_day_v1";
export function syncDailyMissionDay() {
  if (typeof window === "undefined") return;
  const today = new Date().toISOString().slice(0, 10);
  if (localStorage.getItem(DAILY_DAY_KEY) !== today) {
    localStorage.setItem(DAILY_DAY_KEY, today);
    localStorage.setItem("zenkai_beta_opened", "0");
    localStorage.setItem("zenkai_beta_recycled", "0");
    localStorage.setItem("zenkai_beta_claims", "[]");
    localStorage.setItem("zenkai_beta_daily_zenkai_pack", "0");
    localStorage.setItem("zenkai_beta_daily_cards", "0");
  }
}
export function recordDailyBoosterOpen(count = 1) {
  if (typeof window === "undefined") return;
  syncDailyMissionDay();
  const prev = Number(localStorage.getItem("zenkai_beta_opened") || "0");
  localStorage.setItem("zenkai_beta_opened", String(prev + Math.max(1, count)));
  const prevCards = Number(localStorage.getItem("zenkai_beta_daily_cards") || "0");
  localStorage.setItem("zenkai_beta_daily_cards", String(prevCards + Math.max(1, count) * 5));
}
export function recordDailyRecycle(count = 1) {
  if (typeof window === "undefined") return;
  syncDailyMissionDay();
  const prev = Number(localStorage.getItem("zenkai_beta_recycled") || "0");
  localStorage.setItem("zenkai_beta_recycled", String(prev + Math.max(1, count)));
}

export function recordDailyZenkaiPackOpen(count = 1) {
  if (typeof window === "undefined") return;
  syncDailyMissionDay();
  const prev = Number(localStorage.getItem("zenkai_beta_daily_zenkai_pack") || "0");
  localStorage.setItem("zenkai_beta_daily_zenkai_pack", String(prev + Math.max(1, count)));
}
