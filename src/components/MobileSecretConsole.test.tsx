import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MobileSecretConsole } from "./MobileSecretConsole";

function pointer(target: Window | Document | Node | Element, type: string, extra: Record<string, unknown> = {}) {
  // Works in jsdom even when the native PointerEvent constructor is absent.
  const event = new Event(type, { bubbles: true, cancelable: true });
  for (const [key, value] of Object.entries({ pointerType: "touch", pointerId: 1, isPrimary: true, clientX: 10, clientY: 10, ...extra })) {
    Object.defineProperty(event, key, { value });
  }
  fireEvent(target, event);
}
function mount(enabled = true) {
  const unlock = vi.fn();
  const navigate = vi.fn();
  render(<><MobileSecretConsole enabled={enabled} onUnlock={unlock}/><a href="#accueil" data-secret-logo onClick={event => { event.preventDefault(); navigate(); }}>Logo</a></>);
  return { logo: screen.getByText("Logo"), unlock, navigate };
}
function hold(logo: HTMLElement) {
  pointer(logo, "pointerdown");
  act(() => vi.advanceTimersByTime(2000));
  pointer(logo, "pointerup");
}

describe("terminal secret tactile", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(document, "hidden", "get").mockReturnValue(false); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("preserves short taps and mouse clicks; blocks the long-press navigation", () => {
    const {logo, navigate, unlock} = mount();
    pointer(logo, "pointerdown");
    act(() => vi.advanceTimersByTime(1999));
    pointer(logo, "pointerup");
    fireEvent.click(logo);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    pointer(logo, "pointerdown", { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(3000));
    pointer(logo, "pointerup");
    expect(screen.queryByRole("dialog")).toBeNull();
    hold(logo);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(logo);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(unlock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Fermer"}));
    pointer(logo, "pointerdown");
    pointer(logo, "pointerup");
    fireEvent.click(logo);
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it.each(["pointermove", "pointercancel", "scroll", "second-touch"])("cancels the hold on %s", type => {
    const {logo} = mount();
    pointer(logo, "pointerdown");
    act(() => vi.advanceTimersByTime(1000));
    if (type === "second-touch") pointer(logo, "pointerdown", {isPrimary: false, pointerId: 2});
    else pointer(logo, type, {clientX: 50});
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("rejects wrong text and submits exactly the original word sequence", () => {
    const {logo, unlock} = mount();
    hold(logo);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, {target: {value: "zenkaix"}});
    fireEvent.click(screen.getByRole("button", {name: "Valider"}));
    expect(unlock).not.toHaveBeenCalled();
    fireEvent.change(field, {target: {value: "ZENKAI"}});
    fireEvent.click(screen.getByRole("button", {name: "Valider"}));
    expect(unlock).toHaveBeenCalledExactlyOnceWith("word", ["z","e","n","k","a","i"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("requires the complete original Konami sequence and resets on close", () => {
    const {logo, unlock} = mount();
    const labels = ["Haut","Haut","Bas","Bas","Gauche","Droite","Gauche","Droite","B","A"];
    const tap = (name: string) => fireEvent.click(screen.getByRole("button", {name}));
    hold(logo);
    labels.slice(0, 9).forEach(tap);
    expect(unlock).not.toHaveBeenCalled();
    tap("Fermer");
    hold(logo);
    tap("A");
    expect(unlock).not.toHaveBeenCalled();
    labels.forEach(tap);
    expect(unlock).toHaveBeenCalledExactlyOnceWith("konami", ["arrowup","arrowup","arrowdown","arrowdown","arrowleft","arrowright","arrowleft","arrowright","b","a"]);
  });

  it("does not open the terminal when disabled", () => {
    const {logo, unlock} = mount(false);
    hold(logo);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(unlock).not.toHaveBeenCalled();
  });
});
