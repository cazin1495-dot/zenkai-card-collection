import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SecretQuestEffects } from "./SecretQuestEffects";

const mocks = vi.hoisted(() => ({
  claim: vi.fn(), invalidate: vi.fn(),
  state: { unlocked: [] as string[], claimed: [] as string[], recycled: 0 },
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: { user: { id: "player-a" } } }) }));
vi.mock("@/hooks/use-secret-quests", () => ({ useSecretQuests: () => ({state: mocks.state, error: false}) }));
const queryClient = { invalidateQueries: mocks.invalidate };
vi.mock("@tanstack/react-query", () => ({useQueryClient: () => queryClient}));
vi.mock("@/lib/secrets.beta2", () => ({claimBeta2BrowserSecret: mocks.claim}));

function pointer(target: Window | Document | Node | Element, type: string) {
  const event = new Event(type, {bubbles: true, cancelable: true});
  for (const [key,value] of Object.entries({pointerType: "touch", pointerId: 1, isPrimary: true, clientX: 10, clientY: 10})) {
    Object.defineProperty(event, key, {value});
  }
  fireEvent(target, event);
}
function hold(logo: HTMLElement) {
  pointer(logo, "pointerdown");
  act(() => vi.advanceTimersByTime(2000));
  pointer(logo, "pointerup");
}
function mount() {
  return render(<><SecretQuestEffects/><a href="#home" data-secret-logo onClick={e=>e.preventDefault()}>Logo</a></>);
}

describe("missions tactiles Beta2", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "beta2");
    vi.useFakeTimers();
    vi.spyOn(document,"hidden","get").mockReturnValue(false);
    mocks.state = {unlocked: [], claimed: [], recycled: 0};
    mocks.claim.mockReset().mockResolvedValue({awarded:true});
    mocks.invalidate.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

  it("uses the existing RPC for both tactile sequences without crediting again after a server claim", async () => {
    const view = mount();
    const logo = screen.getByText("Logo");
    hold(logo);
    fireEvent.change(screen.getByRole("textbox"), {target:{value:"zenkai"}});
    await act(async () => {fireEvent.click(screen.getByRole("button", {name:"Valider"}));});
    expect(mocks.claim).toHaveBeenCalledExactlyOnceWith("player-a", "word", ["z","e","n","k","a","i"]);
    expect(mocks.invalidate).toHaveBeenCalledWith({queryKey:["beta2-secrets","player-a"]});
    // The authoritative snapshot, not a local gesture, marks the quest as claimed.
    mocks.state = {unlocked:["word"], claimed:["word"], recycled:0};
    view.rerender(<><SecretQuestEffects/><a href="#home" data-secret-logo onClick={e=>e.preventDefault()}>Logo</a></>);
    fireEvent.click(screen.getByRole("button", {name:/Fermer la/}));
    for (const key of "zenkai") fireEvent.keyDown(window,{key});
    expect(mocks.claim).toHaveBeenCalledTimes(1);
    hold(logo);
    await act(async () => {
      for (const name of ["Haut","Haut","Bas","Bas","Gauche","Droite","Gauche","Droite","B","A"]) {
        fireEvent.click(screen.getByRole("button", {name}));
      }
    });
    expect(mocks.claim).toHaveBeenNthCalledWith(2,"player-a","konami",["arrowup","arrowup","arrowdown","arrowdown","arrowleft","arrowright","arrowleft","arrowright","b","a"]);
  });

  it("does not count the long press as the tenth logo click", async () => {
    mount();
    const logo = screen.getByText("Logo");
    for(let i=0;i<9;i++) {pointer(logo,"pointerdown");pointer(logo,"pointerup");fireEvent.click(logo);}
    hold(logo);
    fireEvent.click(logo);
    expect(mocks.claim).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Fermer"}));
    for(let i=0;i<10;i++) {pointer(logo,"pointerdown");pointer(logo,"pointerup");fireEvent.click(logo);}
    expect(mocks.claim).toHaveBeenCalledExactlyOnceWith("player-a","clicker",Array(10).fill("logo"));
    await act(async()=>{});
  });
});
