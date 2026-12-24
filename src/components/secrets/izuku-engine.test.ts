// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountIzuku, prepareIzukuAudio } from "./izuku-engine.js";
import { getZenkaiAudioContext } from "@/lib/sfx";
vi.mock("@/lib/sfx", () => ({ getZenkaiAudioContext: vi.fn() }));
const cleanups: (()=>void)[] = [];
const flush = async () => { for (let i=0;i<20;i++) await Promise.resolve(); };
afterEach(() => { cleanups.splice(0).forEach(fn=>fn()); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });
function setup(state: string = "suspended") {
  const root = document.createElement("div");
  root.innerHTML = '<div class="izuku-world"><canvas></canvas><div class="izuku-sub"></div></div>';
  Object.defineProperty(root.querySelector(".izuku-world"), "getAnimations", {value:()=>[]});
  vi.spyOn(HTMLCanvasElement.prototype,"getContext").mockReturnValue({} as CanvasRenderingContext2D);
  vi.stubGlobal("requestAnimationFrame",vi.fn(()=>1)); vi.stubGlobal("cancelAnimationFrame",vi.fn());
  const source = {buffer:null,start:vi.fn(),stop:vi.fn(),connect:vi.fn(),disconnect:vi.fn()};
  const gain = {gain:{setValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()};
  source.connect.mockReturnValue(gain); gain.connect.mockReturnValue(gain);
  const ctx = {state,currentTime:0,destination:{},resume:vi.fn(async()=>{ctx.state="running";}),decodeAudioData:vi.fn(async()=>({duration:13.9})),createBufferSource:vi.fn(()=>source),createGain:vi.fn(()=>gain)};
  vi.mocked(getZenkaiAudioContext).mockReturnValue(ctx as unknown as AudioContext);
  const fetcher=vi.fn(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
  vi.stubGlobal("fetch",fetcher);
  return {root,ctx,source,fetcher,blocked:vi.fn(),done:vi.fn()};
}
describe("Izuku Secret Seal voice",()=>{
  it("requests resume synchronously even if the context is interrupted",()=>{
    const {ctx}=setup("interrupted"); prepareIzukuAudio(); expect(ctx.resume).toHaveBeenCalledOnce();
  });
  it("waits for resume before playing the real voice",async()=>{
    const {root,ctx,source,blocked,done}=setup();
    let resume!:()=>void;
    ctx.resume.mockImplementationOnce(()=>new Promise<void>(resolve=>{resume=()=>{ctx.state="running";resolve();};}));
    cleanups.push(mountIzuku(root,true,.7,done,blocked)); await flush();
    expect(source.start).not.toHaveBeenCalled(); resume(); await flush();
    expect(source.start).toHaveBeenCalledOnce(); expect(blocked).not.toHaveBeenCalled();
  });
  it("offers retry instead of silently playing when resume is blocked",async()=>{
    const {root,ctx,source,blocked,done}=setup(); ctx.resume.mockRejectedValueOnce(Error("blocked"));
    cleanups.push(mountIzuku(root,true,.7,done,blocked)); await flush();
    expect(blocked).toHaveBeenCalledOnce(); expect(source.start).not.toHaveBeenCalled(); expect(done).not.toHaveBeenCalled();
  });
  it("offers retry if the voice fetch fails",async()=>{
    const {root,source,fetcher,blocked,done}=setup("running"); fetcher.mockRejectedValueOnce(Error("network"));
    cleanups.push(mountIzuku(root,true,.7,done,blocked)); await flush();
    expect(blocked).toHaveBeenCalledOnce(); expect(source.start).not.toHaveBeenCalled();
  });
  it("does not force audio if the player disabled it",async()=>{
    const {root,fetcher,blocked,done}=setup(); cleanups.push(mountIzuku(root,false,.7,done,blocked)); await flush();
    expect(fetcher).not.toHaveBeenCalled(); expect(blocked).not.toHaveBeenCalled();
  });
  it("leaves collection replay on the original engine path",async()=>{
    const {root,ctx,source,done}=setup("running"); cleanups.push(mountIzuku(root,true,.7,done)); await flush();
    expect(ctx.resume).not.toHaveBeenCalled(); expect(source.start).toHaveBeenCalledOnce();
  });
});
