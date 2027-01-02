import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const MUSIC_URL = "/shop/plage-sanctuary.m4a";
const PREFERENCE_KEY = "zenkai:beach-music:muted";
type Phase = "ready" | "loading" | "playing" | "blocked" | "muted" | "error";

/** A single audio instance, owned exclusively by the beach shop shell. */
export function BeachShopMusic() {
  const [phase, setPhase] = useState<Phase>("ready");
  const button = useRef<HTMLButtonElement>(null);
  const toggle = useRef<() => void>(() => {});

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    audio.loop = true;
    audio.volume = 0.25;
    audio.src = MUSIC_URL;

    let disposed = false;
    let wanted = true;
    let current: Phase = "ready";
    let generation = 0;
    let pageHidden = false;
    try { wanted = localStorage.getItem(PREFERENCE_KEY) !== "1"; } catch { /* Optional preference. */ }

    function update(next: Phase) {
      current = next;
      if (!disposed) setPhase(next);
    }
    function remember(muted: boolean) {
      try { localStorage.setItem(PREFERENCE_KEY, muted ? "1" : "0"); } catch { /* Audio remains usable. */ }
    }
    function stop() {
      // Invalidate a pending play() before pausing; it must never restart on exit.
      generation += 1;
      audio.pause();
    }
    function failed(reason: unknown, ticket: number) {
      if (disposed || ticket !== generation || !wanted) return;
      const name = typeof reason === "object" && reason !== null && "name" in reason ? reason.name : "";
      update(name === "NotAllowedError" || name === "AbortError" ? "blocked" : "error");
    }
    function start() {
      if (disposed || !wanted || pageHidden || current === "loading" || current === "playing") return;
      const ticket = ++generation;
      update("loading");
      try {
        // Synchronous invocation is important when called from a browser gesture.
        void Promise.resolve(audio.play()).then(() => {
          if (!disposed && ticket === generation && wanted && !pageHidden) update("playing");
        }, (reason: unknown) => failed(reason, ticket));
      } catch (reason) { failed(reason, ticket); }
    }
    function onGesture(event: Event) {
      if (current !== "blocked" || !wanted) return;
      if (event.target instanceof Node && button.current?.contains(event.target)) return;
      start();
    }
    function onError() {
      if (!disposed && wanted && !pageHidden) {
        stop();
        update("error");
      }
    }
    function onPageHide() {
      pageHidden = true;
      stop();
      update(wanted ? "ready" : "muted");
    }
    function onPageShow() {
      pageHidden = false;
      if (wanted) start();
    }
    toggle.current = () => {
      if (disposed) return;
      if (current === "playing" || current === "loading") {
        wanted = false;
        remember(true);
        stop();
        update("muted");
      } else {
        wanted = true;
        remember(false);
        if (current === "error") audio.load();
        start();
      }
    };
    audio.addEventListener("error", onError);
    document.addEventListener("click", onGesture, true);
    document.addEventListener("keydown", onGesture, true);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    if (wanted) start(); else update("muted");

    return () => {
      disposed = true;
      wanted = false;
      toggle.current = () => {};
      document.removeEventListener("click", onGesture, true);
      document.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      audio.removeEventListener("error", onError);
      stop();
      audio.removeAttribute("src");
      audio.load(); // Abort the media request and release the old element.
    };
  }, []);

  const active = phase === "playing" || phase === "loading";
  const label = active ? "Couper la musique" : phase === "error" ? "Réessayer la musique" : "Activer la musique";
  return (
    <button ref={button} type="button" onClick={() => toggle.current()}
      aria-label={label} title={label}
      className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full border border-[#f3d89c99] bg-[#082e42eb] px-3 py-1.5 text-xs font-bold text-[#ffe7ad] hover:bg-[#164b5b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe7ad]">
      {active ? <Volume2 className="size-4 shrink-0" aria-hidden="true" /> : <VolumeX className="size-4 shrink-0" aria-hidden="true" />}
      {phase === "loading" ? "Musique…" : phase === "playing" ? "Musique activée" : phase === "error" ? "Réessayer la musique" : "Activer la musique"}
    </button>
  );
}
