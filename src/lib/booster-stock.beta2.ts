/** The server owns stock and its exact next completion, including rate changes. */
export type OnlineStockTiming = {
  nextAtMs: number | null;
  serverAtMs: number;
  receivedAtMs: number;
  intervalSeconds: number;
  reductionPercent: number;
};

export function parseOnlineStockTiming(
  data: Record<string, unknown>, receivedAtMs = Date.now(),
): OnlineStockTiming | undefined {
  // Older payloads (and legacy clients) do not carry the seasonal timing fields.
  const keys = ["stock_next_at", "stock_interval_seconds", "stock_reduction_percent"];
  if (!keys.some(key => Object.prototype.hasOwnProperty.call(data, key))) return undefined;
  const { stock_next_at: next, server_time: server, stock_interval_seconds: interval,
    stock_reduction_percent: reduction, boosters_stored: stored, stock_capacity: capacity } = data;
  const date = (value: unknown) => typeof value === "string" ? Date.parse(value) : NaN;
  const serverAtMs = date(server);
  const nextAtMs = next === null ? null : date(next);
  if (!Number.isFinite(serverAtMs) || !Number.isFinite(receivedAtMs) ||
    (nextAtMs !== null && (!Number.isFinite(nextAtMs) || nextAtMs <= serverAtMs)) ||
    typeof interval !== "number" || ![600, 540, 480, 420, 360, 300].includes(interval) ||
    typeof reduction !== "number" || reduction !== (600 - interval) / 6 ||
    typeof capacity !== "number" || ![15, 20, 25, 30].includes(capacity) ||
    typeof stored !== "number" || !Number.isInteger(stored) || stored < 0 || stored > 30 ||
    (nextAtMs === null) !== (stored >= capacity)) {
    throw new Error("Échéance de recharge invalide.");
  }
  return { nextAtMs, serverAtMs, receivedAtMs, intervalSeconds: interval, reductionPercent: reduction };
}

export function onlineBoosterSeconds(timing: OnlineStockTiming, nowMs: number): number {
  if (timing.nextAtMs === null) return 0;
  // Relative server duration: a client clock with a fixed offset cannot shift it.
  // At zero, wait for the next authoritative game_state; do not grant stock locally.
  const elapsed = Math.max(0, nowMs - timing.receivedAtMs);
  return Math.max(0, Math.ceil((timing.nextAtMs - timing.serverAtMs - elapsed) / 1000));
}
