import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DuoSecretReveal } from "./DuoSecretReveal";

vi.mock("./DuoSecretCard", () => ({ DuoSecretCard: () => <div data-duo-secret-card="v17" /> }));

describe("DuoSecret V17 native cinematic", () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
  function open(portrait = false, soundEnabled = true, reduced = false, manualReplay = false, blocked = false) {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    if (blocked) play.mockRejectedValueOnce(new Error("Autoplay blocked"));
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: (portrait && query === "(max-aspect-ratio: 1/1)") || (reduced && query === "(prefers-reduced-motion: reduce)") }));
    const onDone = vi.fn();
    render(<DuoSecretReveal soundEnabled={soundEnabled} volume={.65} manualReplay={manualReplay} onDone={onDone} />);
    const video = document.querySelector<HTMLVideoElement>(".duo-secret-cinema");
    if (!video) throw new Error("Missing DuoSecret video");
    return { video, onDone, play };
  }
  it.each([false, true])("uses the native soundtrack and layout (portrait=%s)", portrait => {
    const { video } = open(portrait);
    expect(video).toHaveAttribute("src", portrait ? "/secrets/izuku-katsuki-duo/reveal-mobile.mp4?v=17" : "/secrets/izuku-katsuki-duo/reveal.mp4?v=17");
    expect(video).toHaveAttribute("playsinline");
    expect(video.muted).toBe(false);
    expect(video.volume).toBe(.65);
  });
  it("respects muted game preferences", () => {
    const { video } = open(false, false);
    expect(video.muted).toBe(true);
    expect(video.volume).toBe(0);
  });
  it("reveals the looping card on completion and finishes once", () => {
    const { video, onDone } = open();
    fireEvent.ended(video);
    expect(document.querySelector("[data-duo-secret-card]")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Continuer" });
    fireEvent.click(button); fireEvent.click(button);
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("offers a gesture retry instead of silently playing after autoplay rejection", async () => {
    const { video, play } = open(false, true, false, false, true);
    const button = await screen.findByRole("button", { name: "Relancer la cinématique" });
    expect(video.muted).toBe(false);
    fireEvent.click(button);
    expect(play).toHaveBeenCalledTimes(2);
    fireEvent.playing(video);
    expect(screen.queryByRole("button", { name: "Relancer la cinématique" })).toBeNull();
  });
  it("recovers from a stalled download and permits continuing", () => {
    vi.useFakeTimers();
    const { video, onDone } = open();
    fireEvent.waiting(video);
    act(() => vi.advanceTimersByTime(15000));
    expect(screen.getByRole("button", { name: "Relancer la cinématique" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Passer" }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("does not interrupt a slow start before the longer watchdog", () => {
    vi.useFakeTimers();
    const { video } = open(true);
    fireEvent.waiting(video);
    act(() => vi.advanceTimersByTime(9000));
    expect(screen.queryByRole("button", { name: "Relancer la cinématique" })).toBeNull();
    fireEvent.playing(video);
    act(() => vi.advanceTimersByTime(9000));
    video.currentTime = 1;
    fireEvent.timeUpdate(video);
    act(() => vi.advanceTimersByTime(9000));
    expect(screen.queryByRole("button", { name: "Relancer la cinématique" })).toBeNull();
  });
  it("does not extend a frozen playback by repeated stall events", () => {
    vi.useFakeTimers();
    const { video } = open(true);
    fireEvent.waiting(video);
    act(() => vi.advanceTimersByTime(10000));
    fireEvent.stalled(video);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("button", { name: "Relancer la cinématique" })).toBeTruthy();
    fireEvent.playing(video); // stale event must not hide retry prompt
    expect(screen.getByRole("button", { name: "Relancer la cinématique" })).toBeTruthy();
  });
  it("reloads a failed media source during the explicit retry", () => {
    const { video, play } = open(true);
    const load = vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
    Object.defineProperty(video, "error", { configurable: true, value: { code: 4 } });
    fireEvent.error(video);
    fireEvent.click(screen.getByRole("button", { name: "Relancer la cinématique" }));
    expect(load).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledTimes(2);
    fireEvent.playing(video);
    expect(screen.queryByRole("button", { name: "Relancer la cinématique" })).toBeNull();
  });
  it("offers manual replay under reduced motion", () => {
    const { play } = open(false, true, true, true);
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Lancer la cinématique" }));
    expect(play).toHaveBeenCalledOnce();
  });
  it("does not autoplay a reduced-motion opening", () => {
    const { play } = open(false, true, true);
    expect(play).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Continuer" })).toBeTruthy();
  });
});
