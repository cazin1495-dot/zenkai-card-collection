import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SecretQuestEffects } from "./SecretQuestEffects";

const mocks = vi.hoisted(() => ({
  userId: "player-a" as string | null,
  state: null as {unlocked:string[];claimed:string[];recycled:number} | null,
  error: false,
  claim: vi.fn(), invalidate: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({useAuth:()=>({session:mocks.userId?{user:{id:mocks.userId}}:null})}));
vi.mock("@/hooks/use-secret-quests", () => ({useSecretQuests:()=>({state:mocks.state,error:mocks.error})}));
const queryClient={invalidateQueries:mocks.invalidate};
vi.mock("@tanstack/react-query",()=>({useQueryClient:()=>queryClient}));
vi.mock("@/lib/secrets.beta2",()=>({claimBeta2BrowserSecret:mocks.claim}));

const snapshot=(...ids:string[])=>({unlocked:ids,claimed:ids,recycled:0});
const reveal=()=>screen.queryByRole("button",{name:/Fermer la/});
function closeReveal(){fireEvent.click(screen.getByRole("button",{name:/Fermer la/}));}
function word(){for(const key of "zenkai")fireEvent.keyDown(window,{key});}

describe("Beta2 secret revelation history",()=>{
  beforeEach(()=>{
    vi.stubEnv("MODE","beta2");
    window.localStorage.clear();
    mocks.userId="player-a";mocks.state=snapshot();mocks.error=false;
    mocks.claim.mockReset().mockResolvedValue({awarded:true});
    mocks.invalidate.mockReset().mockResolvedValue(undefined);
  });
  afterEach(()=>{cleanup();window.localStorage.clear();vi.unstubAllEnvs();vi.restoreAllMocks();});

  it("keeps completed secrets after an incomplete snapshot without replaying them",()=>{
    const view=render(<SecretQuestEffects/>);
    mocks.state=snapshot("mirror");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).not.toBeNull();closeReveal();
    mocks.state=snapshot();view.rerender(<SecretQuestEffects/>);
    mocks.state=snapshot("mirror");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).toBeNull();
    mocks.state=snapshot("mirror","night");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).not.toBeNull();closeReveal();expect(reveal()).toBeNull();
  });

  it("does not announce existing claims on the first successful load",()=>{
    mocks.state=null;const view=render(<SecretQuestEffects/>);
    mocks.state=snapshot("word","mirror");mocks.error=true;view.rerender(<SecretQuestEffects/>);
    expect(reveal()).toBeNull();
    mocks.error=false;view.rerender(<SecretQuestEffects/>);
    expect(reveal()).toBeNull();
  });

  it("clears the old queue and history on account switches",()=>{
    const view=render(<SecretQuestEffects/>);
    mocks.state=snapshot("word","mirror");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).not.toBeNull();
    mocks.userId="player-b";mocks.state=snapshot();view.rerender(<SecretQuestEffects/>);
    expect(reveal()).toBeNull();
    mocks.state=snapshot("word");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).not.toBeNull();closeReveal();expect(reveal()).toBeNull();
    mocks.userId="player-a";mocks.state=snapshot("word","mirror");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).toBeNull();
  });

  it("does not repeat a known mission after remount with a stale snapshot",()=>{
    const view=render(<SecretQuestEffects/>);
    mocks.state=snapshot("mirror");view.rerender(<SecretQuestEffects/>);
    closeReveal();view.unmount();
    mocks.state=snapshot();const again=render(<SecretQuestEffects/>);
    mocks.state=snapshot("mirror");again.rerender(<SecretQuestEffects/>);
    expect(reveal()).toBeNull();
  });

  it("announces a new mission once when two listeners observe the same snapshot",()=>{
    const view=render(<><SecretQuestEffects/><SecretQuestEffects/></>);
    mocks.state=snapshot("mirror");view.rerender(<><SecretQuestEffects/><SecretQuestEffects/></>);
    expect(screen.getAllByRole("button",{name:/Fermer la/})).toHaveLength(1);
    closeReveal();expect(reveal()).toBeNull();
  });

  it("does not resubmit a confirmed browser claim while its snapshot is stale",async()=>{
    const view=render(<SecretQuestEffects/>);
    await act(async()=>{word();});
    expect(mocks.claim).toHaveBeenCalledTimes(1);
    await act(async()=>{word();});
    expect(mocks.claim).toHaveBeenCalledTimes(1);expect(reveal()).toBeNull();
    mocks.state=snapshot("word");view.rerender(<SecretQuestEffects/>);
    expect(reveal()).not.toBeNull();closeReveal();
  });

  it("allows retry after a failed RPC and keeps the server snapshot authoritative",async()=>{
    mocks.claim.mockRejectedValueOnce(new Error("network"));
    render(<SecretQuestEffects/>);
    await act(async()=>{word();});await act(async()=>{word();});
    expect(mocks.claim).toHaveBeenCalledTimes(2);expect(reveal()).toBeNull();
  });
});
