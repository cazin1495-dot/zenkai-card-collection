import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGhostMusic } from "./ghost-pack-music";
const h = vi.hoisted(() => ({ prefs: { enabled: true, boosters: true, volume: 40 }, listener: null as (() => void) | null, ctx: null as unknown as AudioContext }));
vi.mock("@/lib/sfx", () => ({ getSoundPreferences: () => h.prefs, getZenkaiAudioContext: () => h.ctx, subscribeSoundPreferences: (f: () => void) => { h.listener = f; return () => { h.listener = null; }; } }));
describe("Ghost Pack music", () => {
  let music: ReturnType<typeof createGhostMusic>;
  let media: { paused: boolean; currentTime: number; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; removeAttribute: ReturnType<typeof vi.fn>; load: ReturnType<typeof vi.fn> };
  let blocked: ReturnType<typeof vi.fn<(value: boolean) => void>>;
  let ramp: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    h.prefs = { enabled: true, boosters: true, volume: 40 };
    media = { paused: true, currentTime: 0, play: vi.fn(async () => { media.paused = false; }), pause: vi.fn(() => { media.paused = true; }), removeAttribute: vi.fn(), load: vi.fn() };
    vi.stubGlobal("Audio", function() { return media; });
    ramp = vi.fn();
    const gain = { gain: { value: 0, cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: ramp }, connect: vi.fn(), disconnect: vi.fn() };
    h.ctx = { state: "running", currentTime: 0, destination: {}, createGain: () => gain, createMediaElementSource: () => ({ connect: () => gain, disconnect: vi.fn() }), resume: vi.fn(async () => {}) } as unknown as AudioContext;
    blocked = vi.fn<(value: boolean) => void>(); music = createGhostMusic(blocked);
  });
  afterEach(() => { music.dispose(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
  it("preloads silently and starts once", async () => { music.prepare(); expect(media.play).not.toHaveBeenCalled(); music.begin(); music.begin(); await flush(); expect(media.play).toHaveBeenCalledTimes(1); expect(ramp.mock.calls.at(-1)?.[0]).toBeCloseTo(.28); expect(ramp.mock.calls.at(-1)?.[1]).toBe(.65); });
  it("fades and pauses for secrets, resuming without resetting position", async () => { music.begin(); await flush(); media.currentTime = 31; music.setSecret(true); expect(ramp).toHaveBeenLastCalledWith(0,.12); vi.advanceTimersByTime(120); expect(media.paused).toBe(true); music.setSecret(false); await flush(); expect(media.play).toHaveBeenCalledTimes(2); expect(media.currentTime).toBe(31); });
  it("honors preferences and stops at the recap", async () => { music.begin(); await flush(); h.prefs.enabled = false; h.listener?.(); expect(media.paused).toBe(true); h.prefs.enabled = true; h.listener?.(); await flush(); media.currentTime = 19; music.end(); expect(media.paused).toBe(true); expect(media.currentTime).toBe(0); });
  it("allows retry after autoplay rejection", async () => { media.play.mockRejectedValueOnce(new Error("blocked")); music.begin(); await flush(); expect(blocked).toHaveBeenLastCalledWith(true); music.retry(); await flush(); expect(blocked).toHaveBeenLastCalledWith(false); });
  it("pauses on a hidden tab and resumes on return", async () => { music.begin(); await flush(); vi.spyOn(document, "hidden", "get").mockReturnValue(true); document.dispatchEvent(new Event("visibilitychange")); expect(media.paused).toBe(true); vi.spyOn(document, "hidden", "get").mockReturnValue(false); document.dispatchEvent(new Event("visibilitychange")); await flush(); expect(media.play).toHaveBeenCalledTimes(2); });
  it("stops on dispose and never resumes", async () => { music.begin(); await flush(); music.dispose(); expect(media.paused).toBe(true); expect(media.removeAttribute).toHaveBeenCalledWith("src"); expect(h.listener).toBeNull(); music.begin(); music.retry(); expect(media.play).toHaveBeenCalledTimes(1); });
});
