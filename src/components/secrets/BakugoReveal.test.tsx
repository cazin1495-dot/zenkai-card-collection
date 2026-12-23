import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BakugoReveal } from "./BakugoReveal";

vi.mock("@/lib/sfx", () => ({ getZenkaiAudioContext: () => null }));
vi.mock("./BakugoCard", () => ({ BakugoCard: () => <div />, BakugoCluster: () => <div /> }));

describe("Bakugo cinematic framing", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  function open() {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: false }));
    const onDone = vi.fn();
    render(<BakugoReveal soundEnabled={false} volume={1} onDone={onDone} />);
    const video = document.querySelector<HTMLVideoElement>(".bakugo-cinema");
    if (!video) throw new Error("Missing cinematic video");
    return { video, onDone };
  }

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
