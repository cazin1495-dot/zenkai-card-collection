import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { VegettoReveal } from "./VegettoReveal";

vi.mock("@/lib/sfx", () => ({ getZenkaiAudioContext: () => null }));
vi.mock("./VegettoCard", () => ({ VegettoCard: () => <div />, VegettoAura: () => <div /> }));

describe("Vegetto V16 cinematic", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });
  function open(portrait: boolean) {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: portrait && query === "(max-aspect-ratio: 1/1)" }));
    const onDone = vi.fn();
    render(<VegettoReveal soundEnabled={false} volume={1} onDone={onDone} />);
    const video = document.querySelector<HTMLVideoElement>(".vegetto-cinema");
    if (!video) throw new Error("Missing Vegetto video");
    return { video, onDone };
  }
  it.each([false, true])("loads the correct V16 master (portrait=%s)", portrait => {
    const { video } = open(portrait);
    expect(video).toHaveAttribute("src", portrait ? "/secrets/vegetto/reveal-mobile.mp4" : "/secrets/vegetto/reveal.mp4");
    expect(video).toHaveAttribute("playsinline");
    expect(screen.getByRole("button", { name: "Passer" })).toBeTruthy();
  });
  it("shows the live card and Continue once the cinema ends", () => {
    const { video, onDone } = open(true);
    fireEvent.ended(video);
    expect(document.querySelector(".vegetto-reveal-card")).toHaveStyle({ opacity: "1" });
    expect(video).toHaveStyle({ opacity: "0" });
    const button = screen.getByRole("button", { name: "Continuer" });
    fireEvent.click(button); fireEvent.click(button);
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("does not trap the player on a video error", () => {
    const { video, onDone } = open(false);
    fireEvent.error(video);
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(onDone).toHaveBeenCalledOnce();
  });
});
