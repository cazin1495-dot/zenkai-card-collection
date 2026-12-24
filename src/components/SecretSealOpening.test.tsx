// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SecretSealOpening, SECRET_SEAL_RELEASE_MS } from "./SecretSealOpening";
const sounds = vi.hoisted(() => ({ playZenkaiSound: vi.fn(), unlockZenkaiAudio: vi.fn() }));
vi.mock("@/lib/sfx", () => sounds);
let reduced = false;
beforeEach(() => {
  reduced = false; vi.useFakeTimers(); vi.clearAllMocks();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
function mount() { return render(<SecretSealOpening><p>Cartes du reçu</p></SecretSealOpening>); }
describe("Introduction du Sceau Secret", () => {
  it("conserve le premier visuel et attend le geste du joueur", () => {
    mount(); expect(screen.getByRole("img").getAttribute("src")).toBe("/seals/secret.webp");
    act(() => vi.advanceTimersByTime(10000)); expect(screen.queryByText("Cartes du reçu")).toBeNull();
    expect(sounds.playZenkaiSound).not.toHaveBeenCalled();
  });
  it("libère les cartes uniquement après l'introduction", () => {
    mount(); fireEvent.click(screen.getByRole("button", {name:"Libérer le sceau"}));
    expect(sounds.playZenkaiSound).toHaveBeenCalledExactlyOnceWith("pack");
    act(() => vi.advanceTimersByTime(SECRET_SEAL_RELEASE_MS - 1)); expect(screen.queryByText("Cartes du reçu")).toBeNull();
    act(() => vi.advanceTimersByTime(1)); expect(screen.getByText("Cartes du reçu")).toBeTruthy();
  });
  it("permet de passer uniquement l'introduction", () => {
    mount(); fireEvent.click(screen.getByRole("button", {name:"Libérer le sceau"}));
    fireEvent.click(screen.getByRole("button", {name:"Passer l’introduction"}));
    expect(screen.getByText("Cartes du reçu")).toBeTruthy(); expect(vi.getTimerCount()).toBe(0);
  });
  it("respecte le mode mouvement réduit", () => {
    reduced = true; mount(); fireEvent.click(screen.getByRole("button", {name:"Libérer le sceau"}));
    expect(screen.getByText("Cartes du reçu")).toBeTruthy();
  });
  it("annule le minuteur lors du démontage", () => {
    const {unmount} = mount(); fireEvent.click(screen.getByRole("button", {name:"Libérer le sceau"}));
    unmount(); expect(vi.getTimerCount()).toBe(0);
  });
});
