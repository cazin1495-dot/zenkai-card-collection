// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ZenkaiSound } from "./sfx";
const key = "zenkai:sound-preferences:v1";
const start = vi.fn();
const disconnect = vi.fn();
function node() {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  return { gain: param(), frequency: param(), connect: (target: unknown) => target, disconnect, start, stop: vi.fn() };
}
class FakeAudio {
  state = "running";
  currentTime = 0;
  sampleRate = 8000;
  destination = node();
  createGain = node;
  createOscillator = node;
  createDynamicsCompressor = node;
  createBiquadFilter = node;
  createBufferSource = node;
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  async resume() { this.state = "running"; }
}
let s: typeof import("./sfx");
beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers(); vi.clearAllMocks();
  window.localStorage.clear(); vi.stubGlobal("AudioContext", FakeAudio);
  s = await import("./sfx");
});
afterEach(() => { s.resetOpeningAudio(); s.stopZenkaiSounds(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const enable = () => s.setSoundPreferences({ enabled: true });
describe("Zenkai audio", () => {
  it("defaults to opt-in at 40 percent", () => {
    expect(s.getSoundPreferences()).toEqual({ enabled: false, volume: 40, boosters: true, ui: true, notifications: true });
    s.playZenkaiSound("rare"); expect(start).not.toHaveBeenCalled();
  });
  it("persists and clamps volume", async () => {
    s.setSoundPreferences({ enabled: true, volume: 150 });
    expect(JSON.parse(localStorage.getItem(key)!).volume).toBe(100);
    vi.resetModules(); s = await import("./sfx");
    expect(s.getSoundPreferences().enabled).toBe(true);
    s.setSoundPreferences({ volume: -5 }); expect(s.getSoundPreferences().volume).toBe(0);
    s.playZenkaiSound("rare"); expect(start).not.toHaveBeenCalled();
  });
  it("notifies subscribers and supports unsubscribe", () => {
    const listener = vi.fn(); const off = s.subscribeSoundPreferences(listener);
    enable(); off(); s.setSoundPreferences({ volume: 20 }); expect(listener).toHaveBeenCalledTimes(1);
  });
  const sounds: ZenkaiSound[] = ["pack", "flip", "common", "uncommon", "rare", "epic", "legend", "myth", "trans", "duo", "discover", "coin", "level", "notify"];
  it.each(sounds)("schedules sound %s", sound => { enable(); s.playZenkaiSound(sound); expect(start).toHaveBeenCalled(); });
  const rarities = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique", "transcendance", "duo"] as const;
  it.each(rarities)("schedules reveal %s", rarity => { enable(); s.playCardRevealSound(rarity); expect(start).toHaveBeenCalled(); });
  it("respects notification and UI toggles", () => {
    enable(); s.setSoundPreferences({ notifications: false, ui: false });
    s.playZenkaiSound("notify"); s.playZenkaiSound("coin"); expect(start).not.toHaveBeenCalled();
  });
  it("allows discovery independently of booster sounds", () => {
    enable(); s.setSoundPreferences({ boosters: false }); s.playCardRevealSound("rare"); expect(start).not.toHaveBeenCalled();
    s.playCardRevealSound("rare", true); expect(start).toHaveBeenCalledTimes(4);
  });
  it("protects reveal against notifications", () => {
    enable(); s.playCardRevealSound("duo"); const count = start.mock.calls.length;
    expect(count).toBeGreaterThan(0); s.playZenkaiSound("notify"); expect(start).toHaveBeenCalledTimes(count);
  });
  it("defers and coalesces level sounds", () => {
    enable(); s.setOpeningAudio(true); s.playZenkaiSound("level"); s.playZenkaiSound("level"); expect(start).not.toHaveBeenCalled();
    s.setOpeningAudio(false); expect(start).toHaveBeenCalledTimes(5); s.setOpeningAudio(false); expect(start).toHaveBeenCalledTimes(5);
  });
  it("cancels pending level when disabled", () => {
    enable(); s.setOpeningAudio(true); s.playZenkaiSound("level"); s.setSoundPreferences({ enabled: false }); enable(); s.setOpeningAudio(false); expect(start).not.toHaveBeenCalled();
  });
  it("cancels pending level on reset", () => {
    enable(); s.setOpeningAudio(true); s.playZenkaiSound("level"); s.resetOpeningAudio(); s.setOpeningAudio(false); expect(start).not.toHaveBeenCalled();
  });
  it("disconnects active sound on stop", () => {
    enable(); s.playZenkaiSound("rare"); expect(start).toHaveBeenCalled(); s.stopZenkaiSounds(); expect(disconnect).toHaveBeenCalled();
  });
  it("handles unsupported audio", () => {
    vi.stubGlobal("AudioContext", undefined); enable(); expect(() => s.playZenkaiSound("rare")).not.toThrow(); expect(start).not.toHaveBeenCalled();
  });
});
