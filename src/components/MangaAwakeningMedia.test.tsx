import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MangaAwakeningCinema, MangaAwakeningTheme, MANGA_AWAKENING_VIDEO_TIMEOUT } from "./MangaAwakeningMedia";
const h = vi.hoisted(() => ({ begin: vi.fn(), retry: vi.fn(), dispose: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/manga-awakening-music", () => ({ createMangaAwakeningMusic: h.create }));
function video() { return screen.getByLabelText("Transformation du booster Zenkai en planche manga") as HTMLVideoElement; }
describe("Manga Awakening media", () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); });
  it("uses the approved silent inline video and completes once", () => {
    const done = vi.fn(); render(<MangaAwakeningCinema onDone={done} />);
    expect(video()).toHaveAttribute("src", "/manga-awakening/reveal.mp4");
    expect(video().muted).toBe(true); expect(video().playsInline).toBe(true);
    fireEvent.ended(video()); fireEvent.ended(video()); expect(done).toHaveBeenCalledTimes(1);
  });
  it("recovers after a video error", () => {
    vi.useFakeTimers(); const done = vi.fn(); render(<MangaAwakeningCinema onDone={done} />);
    fireEvent.error(video()); expect(screen.getByText("MANGA AWAKENING")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1200)); expect(done).toHaveBeenCalledTimes(1);
  });
  it("does not block a committed opening on stalled media", () => {
    vi.useFakeTimers(); const done = vi.fn(); render(<MangaAwakeningCinema onDone={done} />);
    act(() => vi.advanceTimersByTime(MANGA_AWAKENING_VIDEO_TIMEOUT)); expect(done).toHaveBeenCalledTimes(1);
  });
  it("respects reduced motion", () => {
    vi.useFakeTimers(); const original = window.matchMedia; vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: true }));
    const done = vi.fn(); render(<MangaAwakeningCinema onDone={done} />); expect(screen.queryByLabelText("Transformation du booster Zenkai en planche manga")).toBeNull();
    act(() => vi.advanceTimersByTime(1200)); expect(done).toHaveBeenCalledTimes(1);
  });
  it("keeps one theme through recap and fades only when closed", () => {
    h.create.mockReturnValue({ begin: h.begin, retry: h.retry, dispose: h.dispose });
    const view = render(<MangaAwakeningTheme />); view.rerender(<MangaAwakeningTheme recap />);
    expect(h.create).toHaveBeenCalledTimes(1); expect(h.begin).toHaveBeenCalledTimes(1); expect(h.dispose).not.toHaveBeenCalled();
    view.unmount(); expect(h.dispose).toHaveBeenCalledWith(.3);
  });
  it("cleans up immediately when leaving before recap", () => {
    h.create.mockReturnValue({ begin: h.begin, retry: h.retry, dispose: h.dispose });
    const view = render(<MangaAwakeningTheme />); view.unmount(); expect(h.dispose).toHaveBeenCalledWith(0);
  });
});
