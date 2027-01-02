import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BeachShopMusic } from "./BeachShopMusic";

const KEY = "zenkai:beach-music:muted";
let player: HTMLMediaElement | undefined;
beforeEach(() => {
  localStorage.removeItem(KEY);
  player = undefined;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    player = this;
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(KEY);
});

describe("Musique exclusive de la boutique Plage", () => {
  it("demarre en boucle a 25 pour cent et libere la piste en quittant", async () => {
    const { unmount } = render(<BeachShopMusic />);
    await screen.findByText("Musique activée");
    expect(player?.getAttribute("src")).toBe("/shop/plage-sanctuary.m4a");
    expect(player?.loop).toBe(true);
    expect(player?.volume).toBe(0.25);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    unmount();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);
    expect(player?.getAttribute("src")).toBeNull();
    fireEvent.click(document.body);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it("retente apres un geste si la lecture automatique est bloquee", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("Autoplay", "NotAllowedError"));
    render(<><BeachShopMusic /><button type="button">Action boutique</button></>);
    await screen.findByRole("button", { name: "Activer la musique" });
    fireEvent.click(screen.getByRole("button", { name: "Action boutique" }));
    await screen.findByText("Musique activée");
    fireEvent.click(screen.getByRole("button", { name: "Action boutique" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  });

  it("honore le choix de couper le son meme apres une nouvelle visite", async () => {
    const first = render(<BeachShopMusic />);
    await screen.findByText("Musique activée");
    fireEvent.click(screen.getByRole("button", { name: "Couper la musique" }));
    expect(localStorage.getItem(KEY)).toBe("1");
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    fireEvent.click(document.body);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    first.unmount();
    render(<BeachShopMusic />);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Activer la musique" }));
    await screen.findByText("Musique activée");
    expect(localStorage.getItem(KEY)).toBe("0");
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  });

  it("ne redemarre pas si play se termine apres le demontage", async () => {
    let finish!: () => void;
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    const { unmount } = render(<BeachShopMusic />);
    unmount();
    await act(async () => { finish(); });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it("gere le retour navigateur sans empiler les lectures", async () => {
    render(<BeachShopMusic />);
    await screen.findByText("Musique activée");
    fireEvent(window, new Event("pagehide"));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    fireEvent(window, new Event("pageshow"));
    await screen.findByText("Musique activée");
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
    fireEvent(window, new Event("pageshow"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  });

  it("permet un nouvel essai apres une erreur de chargement", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("Format", "NotSupportedError"));
    render(<BeachShopMusic />);
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer la musique" }));
    await waitFor(() => expect(screen.getByText("Musique activée")).toBeVisible());
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);
  });
});
