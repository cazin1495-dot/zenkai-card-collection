import { describe, it, expect, vi } from "vitest";
import { createSingleFlight } from "./game-state-flight";

describe("game state single flight", () => {
  it("shares concurrent requests for the same key", async () => {
    const run = createSingleFlight<number>();
    const request = vi.fn(async () => 42);
    const first = run("player-a", request);
    const second = run("player-a", request);
    expect(first).toBe(second);
    expect(await Promise.all([first, second])).toEqual([42, 42]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("isolates different keys", async () => {
    const run = createSingleFlight<number>();
    const first = run("player-a", async () => 10);
    const second = run("player-b", async () => 20);
    expect(first).not.toBe(second);
    expect(await Promise.all([first, second])).toEqual([10, 20]);
  });

  it("does not cache completed requests", async () => {
    const run = createSingleFlight<number>();
    const request = vi.fn(async () => 42);
    await run("player-a", request);
    await run("player-a", request);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("allows retry after failure", async () => {
    const run = createSingleFlight<number>();
    await expect(run("player-a", async () => { throw new Error("failure"); })).rejects.toThrow("failure");
    expect(await run("player-a", async () => 42)).toBe(42);
  });
});

describe("game state invalidation", () => {
  it("isolates a new request after invalidation", async () => {
    const run = createSingleFlight<number>();
    let finish!: (value: number) => void;
    const old = run("player-a", () => new Promise<number>(resolve => { finish = resolve; }));
    await Promise.resolve();
    run.invalidate("player-a");
    let finishNew!: (value: number) => void;
    const fresh = run("player-a", () => new Promise<number>(resolve => { finishNew = resolve; }));
    await Promise.resolve();
    expect(fresh).not.toBe(old);
    finish(10);
    await old;
    expect(run("player-a", async () => 99)).toBe(fresh);
    finishNew(20);
    expect(await fresh).toBe(20);
  });

  it("clears pending requests", async () => {
    const run = createSingleFlight<number>();
    const old = run("player-a", async () => 10);
    run.clear();
    const fresh = run("player-a", async () => 20);
    expect(fresh).not.toBe(old);
    expect(await Promise.all([old, fresh])).toEqual([10, 20]);
  });
});
