import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RenaissanceCinematic } from "./RenaissanceCinematic";
const receipt = { userId: "player-test", rank: 1, title: "Heritier", copies: 100, zen: 50000, deferred: 0, boosters: 10 };
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false }))); HTMLDialogElement.prototype.showModal = vi.fn(function(this: HTMLDialogElement) { this.setAttribute("open",""); }); HTMLDialogElement.prototype.close = vi.fn(function(this: HTMLDialogElement) { this.removeAttribute("open"); }); });
afterEach(() => { cleanup(); vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("Cinematique Renaissance", () => {
it("respecte les phases de la cinematique", () => { render(<RenaissanceCinematic receipt={receipt} onClose={vi.fn()}/>); expect(screen.getByText("Le sacrifice")).toBeVisible(); act(() => vi.advanceTimersByTime(2000)); expect(screen.getByText("Une nouvelle puissance")).toBeVisible(); act(() => vi.advanceTimersByTime(4000)); expect(screen.getByText("Boosters bonus")).toBeVisible(); });
it("ne revient jamais en arriere apres avoir passe animation", () => { render(<RenaissanceCinematic receipt={receipt} onClose={vi.fn()}/>); fireEvent.click(screen.getByRole("button", {name:/Passer/})); for (const delay of [2000,2000,2000]) { act(() => vi.advanceTimersByTime(delay)); expect(screen.getByText("Boosters bonus")).toBeVisible(); } });
it("conserve les recompenses apres annulation du dialogue", () => { render(<RenaissanceCinematic receipt={receipt} onClose={vi.fn()}/>); fireEvent(screen.getByRole("dialog"),new Event("cancel",{cancelable:true,bubbles:true})); act(() => vi.advanceTimersByTime(2000)); expect(screen.getByText("Boosters bonus")).toBeVisible(); });
it("respecte la preference de mouvement reduit", () => { vi.stubGlobal("matchMedia",vi.fn(() => ({matches:true}))); render(<RenaissanceCinematic receipt={receipt} onClose={vi.fn()}/>); expect(screen.getByText("Boosters bonus")).toBeVisible(); });
it("confirme explicitement le recu", () => { const onClose=vi.fn(); render(<RenaissanceCinematic receipt={receipt} onClose={onClose}/>); fireEvent.click(screen.getByRole("button", {name:/Passer/})); fireEvent.click(screen.getByRole("button", {name:/Commencer ma nouvelle/})); expect(onClose).toHaveBeenCalledTimes(1); });
});
