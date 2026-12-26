import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ZoomableCard, ZoomableCollectionCard } from "./CardZoom";
import type { Card } from "@/lib/cards";

vi.mock("@/components/AnimeCard", () => ({ AnimeCard: () => <div>Carte</div> }));
vi.mock("@/components/Transcendance", () => ({ InspectableCard: () => <div>Carte</div> }));
vi.mock("@/lib/sfx", () => ({ getSoundPreferences: () => ({ enabled: true, boosters: true, volume: 65 }), stopZenkaiSounds: vi.fn(), unlockZenkaiAudio: vi.fn() }));
vi.mock("@/components/secrets/SukunaReveal", () => ({ SukunaReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Sukuna {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/LuffyReveal", () => ({ LuffyReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Luffy {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/IzukuReveal", () => ({ IzukuReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Izuku {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/BakugoReveal", () => ({ BakugoReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Bakugo {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/VegettoReveal", () => ({ VegettoReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Vegetto {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/LeviReveal", () => ({ LeviReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Levi {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/GohanReveal", () => ({ GohanReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Gohan {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/LightReveal", () => ({ LightReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>Light {String(soundEnabled)} {volume}</button> }));
vi.mock("@/components/secrets/DuoSecretReveal", () => ({ DuoSecretReveal: ({ onDone, soundEnabled, volume }: { onDone: () => void; soundEnabled: boolean; volume: number }) => <button onClick={onDone}>DuoSecret {String(soundEnabled)} {volume}</button> }));

const secret: Card = { id: "sukuna-secret", name: "Sukuna", rarity: "secrete", title: "", description: "", sort_order: 0 };
const replay = /Rejouer la cin.matique/;

afterEach(cleanup);

describe("secret collection replay", () => {
  it.each([["sukuna-secret", "Sukuna"], ["luffy-secret", "Luffy"], ["izuku-secret", "Izuku"], ["bakugo-secret", "Bakugo"], ["vegetto-secret", "Vegetto"], ["levi-secret", "Levi"], ["gohan-secret", "Gohan"], ["light-secret", "Light"], ["izuku-katsuki-duo-secret", "DuoSecret"]])("replays the correct cinematic for %s", (id, name) => {
    render(<ZoomableCollectionCard card={{ ...secret, id, name }} count={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Agrandir/ }));
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("button", { name: replay }));
      fireEvent.click(screen.getByRole("button", { name: name + " true 0.65" }));
      expect(screen.getByRole("button", { name: replay })).toBeTruthy();
    }
  });
  it("does not expose replay in previews", () => {
    render(<ZoomableCard card={secret} />);
    fireEvent.click(screen.getByRole("button", { name: /Agrandir/ }));
    expect(screen.queryByRole("button", { name: replay })).toBeNull();
  });
  it("does not expose replay for locked cards", () => {
    render(<ZoomableCollectionCard card={secret} locked />);
    expect(screen.queryByRole("button", { name: /Agrandir/ })).toBeNull();
    expect(screen.queryByRole("button", { name: replay })).toBeNull();
  });
  it("does not expose replay for ordinary cards", () => {
    render(<ZoomableCollectionCard card={{ ...secret, id: "common", rarity: "commune" }} count={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Agrandir/ }));
    expect(screen.queryByRole("button", { name: replay })).toBeNull();
  });
  it("does not expose replay inside nested details", () => {
    render(<ZoomableCollectionCard card={secret} count={1} allowSecretReplay={false} />);
    fireEvent.click(screen.getByRole("button", { name: /Agrandir/ }));
    expect(screen.queryByRole("button", { name: replay })).toBeNull();
  });
});
