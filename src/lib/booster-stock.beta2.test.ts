import { describe, expect, it } from "vitest";
import { onlineBoosterSeconds, parseOnlineStockTiming } from "./booster-stock.beta2";

const server = Date.parse("2026-12-10T23:00:00Z");
const client = server + 2 * 3600_000; // Incorrect client timezone/clock, deliberately.
function payload(interval: number, seconds = interval) {
  return { server_time: new Date(server).toISOString(),
    stock_next_at: new Date(server + seconds * 1000).toISOString(),
    stock_interval_seconds: interval, stock_reduction_percent: (600 - interval) / 6,
    boosters_stored: 10, stock_capacity: 15 };
}

describe("Authoritative booster recharge", () => {
  it.each([600,540,480,420,360,300])("uses the %i-second interval", interval => {
    const timing = parseOnlineStockTiming(payload(interval),client)!;
    expect(onlineBoosterSeconds(timing,client)).toBe(interval);
    expect(onlineBoosterSeconds(timing,client+1000)).toBe(interval-1);
    expect(onlineBoosterSeconds(timing,client+interval*1000)).toBe(0);
    expect(onlineBoosterSeconds(timing,client+interval*1000+60_000)).toBe(0);
  });
  it("respects a server deadline crossing a rate boundary instead of recalculating it", () => {
    const timing = parseOnlineStockTiming(payload(300,480),client)!;
    expect(onlineBoosterSeconds(timing,client)).toBe(480);
    expect(onlineBoosterSeconds(timing,client+123_500)).toBe(357);
  });
  it("handles full and over-cap stock without another recharge", () => {
    for (const stored of [15,16]) {
      const timing = parseOnlineStockTiming({...payload(480),stock_next_at:null,boosters_stored:stored},client)!;
      expect(onlineBoosterSeconds(timing,client)).toBe(0);
    }
  });
  it("preserves capacity above the free cap", () => {
    const timing = parseOnlineStockTiming({...payload(480),boosters_stored:16,stock_capacity:20},client)!;
    expect(onlineBoosterSeconds(timing,client)).toBe(480);
  });
  it("accepts legacy states but rejects incomplete seasonal states", () => {
    expect(parseOnlineStockTiming({server_time:new Date(server).toISOString()})).toBeUndefined();
    expect(()=>parseOnlineStockTiming({stock_interval_seconds:480})).toThrow();
  });
  it("rejects malformed or contradictory timing", () => {
    for (const p of [{...payload(480), stock_reduction_percent:50},
      {...payload(480), stock_next_at:"invalid"}, {...payload(480),stock_next_at:null},
      {...payload(480),boosters_stored:15}, {...payload(480),server_time:"invalid"},
      {...payload(480),stock_next_at:new Date(server-1000).toISOString()}]) {
      expect(()=>parseOnlineStockTiming(p,client)).toThrow();
    }
  });
});
