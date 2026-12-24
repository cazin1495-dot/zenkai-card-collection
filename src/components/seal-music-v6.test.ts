// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSealMusic } from "./seal-music-v6";
const m=vi.hoisted(()=>({prefs:{enabled:true,boosters:true,volume:70}, subscribe:vi.fn(), unsubscribe:vi.fn()}));
vi.mock("@/lib/sfx",()=>({getSoundPreferences:()=>m.prefs,subscribeSoundPreferences:m.subscribe}));
let notify:()=>void;
let hidden=false;
const disposers: Array<()=>void>=[];
beforeEach(()=>{
  vi.clearAllMocks(); m.prefs={enabled:true,boosters:true,volume:70}; hidden=false;
  vi.spyOn(document,"hidden","get").mockImplementation(()=>hidden);
  m.subscribe.mockImplementation((fn:()=>void)=>{notify=fn;return m.unsubscribe;});
});
afterEach(()=>{disposers.splice(0).forEach(fn=>fn());vi.restoreAllMocks();});
function mount(){
  const a=document.createElement("audio"); let paused=true;
  Object.defineProperties(a,{readyState:{get:()=>1},duration:{get:()=>236},paused:{get:()=>paused}});
  const play=vi.spyOn(a,"play").mockImplementation(async()=>{paused=false;});
  const pause=vi.spyOn(a,"pause").mockImplementation(()=>{paused=true;});
  const blocked=vi.fn(); const music=createSealMusic(a,blocked);disposers.push(()=>music.dispose());
  return {a,play,pause,blocked,music};
}
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
describe("Musique Sceau Secret",()=>{
  it("ne démarre qu'au geste et au repère 21,8 s",async()=>{const {a,play,music}=mount();expect(play).not.toHaveBeenCalled();music.begin(21.8);await flush();expect(a.currentTime).toBe(21.8);expect(a.volume).toBe(.7);expect(a.muted).toBe(false);expect(play).toHaveBeenCalledTimes(1);});
  it("pause immédiatement la musique et reprend sans rembobiner",async()=>{const {a,play,music}=mount();music.begin(21.8);await flush();a.currentTime=47;music.setSecret(true);expect(a.muted).toBe(true);expect(a.paused).toBe(true);music.retry();expect(play).toHaveBeenCalledTimes(1);music.setSecret(false);await flush();expect(a.currentTime).toBe(47);expect(a.muted).toBe(false);expect(play).toHaveBeenCalledTimes(2);});
  it("respecte le son désactivé puis réactivé",async()=>{const {a,play,music}=mount();m.prefs.enabled=false;music.begin(21.8);expect(play).not.toHaveBeenCalled();m.prefs.enabled=true;notify();await flush();expect(play).toHaveBeenCalledTimes(1);m.prefs.boosters=false;notify();expect(a.muted).toBe(true);expect(a.paused).toBe(true);});
  it("coupe le son quand la page est masquée",async()=>{const {a,music}=mount();music.begin(21.8);await flush();a.currentTime=55;hidden=true;document.dispatchEvent(new Event("visibilitychange"));expect(a.paused).toBe(true);hidden=false;document.dispatchEvent(new Event("visibilitychange"));await flush();expect(a.currentTime).toBe(55);expect(a.paused).toBe(false);});
  it("arrête définitivement à la sortie et désabonne les préférences",async()=>{const {a,play,music}=mount();music.begin(21.8);await flush();music.dispose();expect(a.paused).toBe(true);expect(a.muted).toBe(true);expect(m.unsubscribe).toHaveBeenCalledTimes(1);music.retry();music.setSecret(false);expect(play).toHaveBeenCalledTimes(1);});
  it("autorise une reprise manuelle si le navigateur bloque le son",async()=>{const {a,play,music,blocked}=mount();play.mockRejectedValueOnce(new Error("autoplay"));music.begin(21.8);await flush();expect(blocked).toHaveBeenLastCalledWith(true);expect(a.muted).toBe(true);music.retry();await flush();expect(blocked).toHaveBeenLastCalledWith(false);expect(a.paused).toBe(false);});
});
