import { describe, expect, it } from "vitest";
import { adventAvailableCount, adventClosed, parseAdventClaim, parseAdventState } from "./advent.beta2";
const receipt = { day: 1, claimed_at: "2026-12-08T10:00:00Z", reward: { zen: 1000, bonus_boosters: 2, reward_packs: {}, cosmetics: [] } };
const state = { server_time: "2026-12-08T10:00:00Z", enabled_at: "2026-12-07T22:00:00Z", active: true, available_through: 8, closes_at: "2026-12-25T23:00:00Z", next_unlock_at: "2026-12-08T23:00:00Z", claims: [receipt], cosmetics: [] };
describe("Advent 2026 server responses", () => {
  it("counts catch-up gifts using only server availability", () => expect(adventAvailableCount(parseAdventState(state))).toBe(7));
  it("keeps receipts after the Paris midnight closure", () => {
    const closed = parseAdventState({...state, server_time: state.closes_at, active: false, available_through: 0, next_unlock_at: null});
    expect(adventClosed(closed)).toBe(true); expect(adventAvailableCount(closed)).toBe(0); expect(closed.claims).toHaveLength(1);
  });
  it("keeps the calendar closed before activation", () => expect(adventAvailableCount(parseAdventState({...state, enabled_at: null, active: false, available_through: 0, claims: [], next_unlock_at: null}))).toBe(0));
  it("rejects duplicate claim records and invalid dates", () => {
    expect(() => parseAdventState({...state, claims: [receipt,receipt]})).toThrow();
    expect(() => parseAdventState({...state, server_time: "bad"})).toThrow();
  });
  it("rejects mismatched receipts and nonexistent rewards", () => {
    expect(() => parseAdventClaim({...receipt, already_claimed: false}, 2)).toThrow();
    expect(() => parseAdventClaim({...receipt, already_claimed: false, reward:{...receipt.reward,reward_packs:{potion:1}}},1)).toThrow();
  });
  it("accepts an idempotent retry receipt", () => expect(parseAdventClaim({...receipt,already_claimed:true},1).already_claimed).toBe(true));
});
