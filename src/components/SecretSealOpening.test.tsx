// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SecretSealOpening, SECRET_SEAL_RELEASE_MS } from "./SecretSealOpening";
const mocks = vi.hoisted(() => ({ unlock: vi.fn(), create: vi.fn(), begin: vi.fn(), setCue: vi.fn(), setSecret: vi.fn(), retry: vi.fn(), dispose: vi.fn() }));
vi.mock("@/lib/sfx", () => ({ unlockZenkaiAudio: mocks.unlock }));
vi.mock("./seal-music-v6", () => ({ createSealMusic: mocks.create }));
vi.mock("./DragonBreathV4", () => ({ DragonBreath: () => <div data-testid="dragon" /> }));
let reduced = false;
beforeEach(() => {
  reduced = false; vi.useFakeTimers(); vi.clearAllMocks();
  mocks.create.mockReturnValue({begin:mocks.begin,setCue:mocks.setCue,setSecret:mocks.setSecret,retry:mocks.retry,dispose:mocks.dispose});
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
function mount() { return render(<SecretSealOpening>{signal => <><p>Cartes du reçu</p><button onClick={()=>signal(true)}>Cinématique</button><button onClick={()=>signal(false)}>Fin de cinématique</button></>}</SecretSealOpening>); }
function release() { fireEvent.click(screen.getByRole("button", {name:"Libérer le sceau"})); }
describe("Introduction du Sceau Secret V8", () => {
  it("réutilise le lecteur préchargé par le hub sans en créer un second", () => {
    const ref = createRef<HTMLAudioElement>();
    const v = render(<><audio ref={ref} src="/seals/theme-dragon-v2.m4a" preload="auto" /><SecretSealOpening audioRef={ref}>{()=> <p>Cartes</p>}</SecretSealOpening></>);
    expect(v.container.querySelectorAll("audio")).toHaveLength(1);
    expect(mocks.create).toHaveBeenCalledWith(ref.current, expect.any(Function));
    release(); expect(mocks.begin).toHaveBeenCalledExactlyOnceWith(0);
  });
  it("conserve le premier visuel et attend le geste du joueur", () => {
    mount(); expect(screen.getByRole("img").getAttribute("src")).toBe("/seals/secret.webp");
    act(() => vi.advanceTimersByTime(10000)); expect(screen.queryByText("Cartes du reçu")).toBeNull();
    expect(mocks.begin).not.toHaveBeenCalled();
    expect(screen.queryByRole("spinbutton")).toBeNull();
  });
  it("lance le souffle et la musique puis libère les cartes après 4,8 s", () => {
    mount(); release(); expect(mocks.unlock).toHaveBeenCalledTimes(1); expect(mocks.begin).toHaveBeenCalledExactlyOnceWith(0);
    expect(screen.getByTestId("dragon")).toBeTruthy();
    act(() => vi.advanceTimersByTime(SECRET_SEAL_RELEASE_MS - 1)); expect(screen.queryByText("Cartes du reçu")).toBeNull();
    act(() => vi.advanceTimersByTime(1)); expect(screen.getByText("Cartes du reçu")).toBeTruthy();
    expect(screen.queryByTestId("dragon")).toBeNull(); expect(mocks.dispose).not.toHaveBeenCalled();
  });
  it("permet de passer uniquement l'introduction", () => {
    mount(); release(); fireEvent.click(screen.getByRole("button", {name:"Passer l’introduction"}));
    expect(screen.getByText("Cartes du reçu")).toBeTruthy(); expect(vi.getTimerCount()).toBe(0);
  });
  it("respecte le mode mouvement réduit", () => {
    reduced = true; mount(); release(); expect(screen.getByText("Cartes du reçu")).toBeTruthy(); expect(screen.queryByTestId("dragon")).toBeNull();
  });
  it("annule le minuteur et arrête le lecteur lors du démontage", () => {
    const {unmount} = mount(); release(); unmount(); expect(vi.getTimerCount()).toBe(0); expect(mocks.dispose).toHaveBeenCalledTimes(1);
  });
  it("transmet les signaux de début et fin de cinématique", () => {
    reduced=true; mount(); release(); fireEvent.click(screen.getByText("Cinématique")); fireEvent.click(screen.getByText("Fin de cinématique"));
    expect(mocks.setSecret.mock.calls).toEqual([[true],[false]]);
  });
  it("garde le même lecteur au récapitulatif et le détruit à la sortie", () => {
    reduced=true; const v=mount(); release(); const audio=v.container.querySelector("audio");
    expect(audio?.getAttribute("src")).toBe("/seals/theme-dragon-v2.m4a");
    v.rerender(<SecretSealOpening>{()=> <p>Récapitulatif</p>}</SecretSealOpening>);
    expect(screen.getByText("Récapitulatif")).toBeTruthy(); expect(v.container.querySelector("audio")).toBe(audio);
    expect(mocks.create).toHaveBeenCalledTimes(1); expect(mocks.begin).toHaveBeenCalledTimes(1); expect(mocks.dispose).not.toHaveBeenCalled();
    v.rerender(<p>Boosters</p>); expect(mocks.dispose).toHaveBeenCalledTimes(1); expect(v.container.querySelector("audio")).toBeNull();
  });
});
