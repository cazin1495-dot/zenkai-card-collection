import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { GhostPackOpening, GHOST_CINEMATIC_MS } from "./GhostPackOpening";
import type { PulledCard } from "@/lib/cards";

vi.mock("@/components/CardReveal", () => ({ CardReveal: ({ cards, onDone, ghostPack, transcendanceGuaranteed, backTheme }: {
  cards: PulledCard[]; onDone: () => void; ghostPack: boolean; transcendanceGuaranteed: boolean; backTheme?: { image: string };
}) => <button onClick={onDone} data-ghost={ghostPack} data-guaranteed={transcendanceGuaranteed} data-back={backTheme?.image}>{cards.map(c => c.userCardId).join(",")}</button> }));
const cards: PulledCard[] = Array.from({ length: 5 }, (_, i) => ({ userCardId: `ghost-${i}`, card: { id: `c-${i}`, name: `Card ${i}`, title: "", description: "", sort_order: i, rarity: "legendaire" } }));
describe("Ghost Pack V5", () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  it("keeps cards hidden for 15 seconds and requires opening the pack", () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const done = vi.fn();
    render(<GhostPackOpening cards={cards} onDone={done} />);
    expect(screen.queryByRole("button", { name: "Ouvrir le Ghost Pack" })).toBeNull();
    act(() => vi.advanceTimersByTime(GHOST_CINEMATIC_MS - 1));
    expect(screen.queryByRole("button", { name: "Ouvrir le Ghost Pack" })).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir le Ghost Pack" }));
    const reveal = screen.getByRole("button", { name: "ghost-0,ghost-1,ghost-2,ghost-3,ghost-4" });
    expect(reveal).toHaveAttribute("data-ghost", "true");
    expect(reveal).toHaveAttribute("data-guaranteed", "true");
    expect(reveal).toHaveAttribute("data-back", "/ghost-pack/card-back-corrupted-v2.webp");
    fireEvent.click(reveal); fireEvent.click(reveal);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("skips only the apparition, not the five cards", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const done = vi.fn();
    render(<GhostPackOpening cards={cards} onDone={done} />);
    fireEvent.click(screen.getByRole("button", { name: "Passer l'apparition" }));
    expect(screen.getByRole("button", { name: "Ouvrir le Ghost Pack" })).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
  });
  it("respects reduced motion without hiding the pack", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<GhostPackOpening cards={cards} onDone={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Ouvrir le Ghost Pack" })).toBeTruthy();
  });
});
