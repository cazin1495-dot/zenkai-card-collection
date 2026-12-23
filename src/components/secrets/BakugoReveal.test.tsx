import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BakugoReveal } from "./BakugoReveal";

vi.mock("@/lib/sfx", () => ({ getZenkaiAudioContext: () => null }));
vi.mock("./BakugoCard", () => ({ BakugoCard: () => <div />, BakugoCluster: () => <div /> }));

describe("Bakugo cinematic framing", () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

  function open({ manualReplay = false, reduced = false, failFirst = false } = {}) {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    if (failFirst) play.mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"));
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: reduced }));
    const onDone = vi.fn();
    render(<BakugoReveal manualReplay={manualReplay} soundEnabled={false} volume={1} onDone={onDone} />);
    const video = document.querySelector<HTMLVideoElement>(".bakugo-cinema");
    if (!video) throw new Error("Missing cinematic video");
    return { video, onDone, play };
  }

  it("offers a direct user-initiated retry when replay autoplay is blocked", async () => {
    const { video, play, onDone } = open({ manualReplay: true, failFirst: true });
    const retry = await screen.findByRole("button", { name: "Relancer la cinématique" });
    expect(play).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".bakugo-reveal-card")).toHaveStyle({ opacity: "0" });
    fireEvent.click(retry);
    expect(play).toHaveBeenCalledTimes(2);
    fireEvent.playing(video);
    fireEvent.ended(video);
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("offers explicit playback for collection replay with reduced motion", () => {
    const { video, play } = open({ manualReplay: true, reduced: true });
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Lancer la cinématique" }));
    expect(play).toHaveBeenCalledOnce();
    fireEvent.playing(video);
    fireEvent.ended(video);
    expect(screen.getByRole("button", { name: "Continuer" })).toBeTruthy();
  });

  it("still skips automatic drop animation when reduced motion is enabled", () => {
    const { play } = open({ reduced: true });
    expect(play).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Continuer" })).toBeTruthy();
  });

  it("offers a manual replay retry after a prolonged playback stall", () => {
    vi.useFakeTimers();
    const { video, play } = open({ manualReplay: true });
    fireEvent.playing(video);
    fireEvent.waiting(video);
    act(() => { vi.advanceTimersByTime(5000); });
    fireEvent.click(screen.getByRole("button", { name: "Relancer la cinématique" }));
    expect(play).toHaveBeenCalledTimes(2);
    fireEvent.playing(video);
    fireEvent.ended(video);
    expect(screen.getByRole("button", { name: "Continuer" })).toBeTruthy();
  });

  it("keeps dialogue framing, then zooms before the first card frame", () => {
    const { video } = open();
    video.currentTime = 10.54;
    fireEvent.timeUpdate(video);
    expect(video).not.toHaveClass("bakugo-cinema-card-phase");
    video.currentTime = 254 / 24;
    fireEvent.timeUpdate(video);
    expect(video).toHaveClass("bakugo-cinema-card-phase");
    video.currentTime = 12;
    fireEvent.timeUpdate(video);
    expect(video).toHaveClass("bakugo-cinema-card-phase");
    expect(screen.getByRole("button", { name: "Passer" })).toBeTruthy();
    video.currentTime = 0;
    fireEvent.timeUpdate(video);
    expect(video).not.toHaveClass("bakugo-cinema-card-phase");
  });

  it("preserves the final card and Continue action when the video ends", () => {
    const { video, onDone } = open();
    video.currentTime = 14;
    fireEvent.timeUpdate(video);
    fireEvent.ended(video);
    expect(document.querySelector(".bakugo-reveal-card")).toHaveStyle({ opacity: "1" });
    expect(video).toHaveStyle({ opacity: "0" });
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(onDone).toHaveBeenCalledOnce();
  });
});
