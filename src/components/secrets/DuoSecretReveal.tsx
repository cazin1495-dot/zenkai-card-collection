import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DuoSecretCard } from "./DuoSecretCard";
import "./duo-secret.css";

type Props = { soundEnabled: boolean; volume: number; onDone: () => void; manualReplay?: boolean };

/** V17 video and original soundtrack share a single native media clock. */
export function DuoSecretReveal({ soundEnabled, volume, onDone, manualReplay = false }: Props) {
  const [portrait] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-aspect-ratio: 1/1)").matches);
  const [revealed, setRevealed] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [prompt, setPrompt] = useState<"motion" | "retry" | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const retry = useRef<() => void>(() => {});
  const done = useRef(onDone);
  const finished = useRef(false);
  done.current = onDone;
  const audible = soundEnabled && Number.isFinite(volume) && volume > 0;
  function finish() {
    if (finished.current) return;
    finished.current = true;
    video.current?.pause();
    done.current();
  }
  useLayoutEffect(() => {
    const v = video.current;
    if (!v) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, settled = false, waitingForTap = false, attempt = 0;
    let lastMediaTime = 0;
    let timer: number | undefined;
    const clear = () => { window.clearTimeout(timer); timer = undefined; };
    function settle() {
      if (disposed || settled || finished.current) return;
      settled = true; waitingForTap = false; ++attempt; clear();
      v!.pause(); setPrompt(null); setRevealed(true);
    }
    function offer(reason: "motion" | "retry") {
      if (disposed || settled || finished.current || waitingForTap) return;
      waitingForTap = true; ++attempt; clear(); v!.pause(); setPrompt(reason);
    }
    // Measure lack of media progress, not the number of waiting/stalled events.
    function watchdog() {
      if (timer === undefined && !disposed && !settled && !waitingForTap && !finished.current) {
        timer = window.setTimeout(() => { timer = undefined; offer("retry"); }, 15000);
      }
    }
    function playing() {
      if (disposed || settled || waitingForTap || finished.current) return;
      lastMediaTime = v!.currentTime;
      clear(); watchdog(); setPrompt(null);
    }
    function timeupdate() {
      if (disposed || settled || waitingForTap || finished.current) return;
      if (v!.currentTime > lastMediaTime) {
        lastMediaTime = v!.currentTime;
        clear(); watchdog();
      }
    }
    function start() {
      if (disposed || settled || finished.current) return;
      const token = ++attempt;
      waitingForTap = false; setPrompt(null); clear();
      lastMediaTime = v!.currentTime;
      try {
        v!.playsInline = true;
        v!.muted = !audible; v!.defaultMuted = !audible;
        // iOS controls hardware volume itself; do not let an unsupported setter block playback.
        try { v!.volume = audible ? Math.max(0, Math.min(1, volume)) : 0; } catch { /* muted still applies */ }
        if (v!.error) v!.load();
        watchdog();
        // In the normal drop/replay this layout effect runs inside the original click.
        // A retry is also synchronous, with no fetch/await before native play().
        void Promise.resolve(v!.play()).catch(() => { if (token === attempt) offer("retry"); });
      } catch { if (token === attempt) offer("retry"); }
    }
    retry.current = () => { if (waitingForTap) start(); };
    function onMotion() {
      setReduced(motion.matches);
      if (motion.matches) settle();
    }
    const error = () => offer("retry");
    v.addEventListener("playing", playing);
    v.addEventListener("timeupdate", timeupdate);
    v.addEventListener("waiting", watchdog);
    v.addEventListener("stalled", watchdog);
    v.addEventListener("ended", settle);
    v.addEventListener("error", error);
    motion.addEventListener("change", onMotion);
    setReduced(motion.matches);
    if (motion.matches) {
      if (manualReplay) offer("motion"); else settle();
    } else start();
    return () => {
      disposed = true; ++attempt; clear(); retry.current = () => {};
      v.removeEventListener("playing", playing);
      v.removeEventListener("timeupdate", timeupdate);
      v.removeEventListener("waiting", watchdog);
      v.removeEventListener("stalled", watchdog);
      v.removeEventListener("ended", settle);
      v.removeEventListener("error", error);
      motion.removeEventListener("change", onMotion);
      v.pause(); document.body.style.overflow = previous;
    };
  }, [audible, volume, manualReplay]);
  return createPortal(<div className="duo-secret-stage" data-layout={portrait ? "portrait" : "landscape"} role="dialog" aria-modal="true" aria-label="Révélation secrète">
    <video ref={video} className="duo-secret-cinema" style={{ opacity: revealed || prompt ? 0 : 1 }} src={portrait ? "/secrets/izuku-katsuki-duo/reveal-mobile.mp4?v=17" : "/secrets/izuku-katsuki-duo/reveal.mp4?v=17"} muted={!audible} playsInline preload="auto" aria-hidden="true" />
    <div className="duo-secret-reveal-card" style={{ opacity: revealed ? 1 : 0 }} aria-hidden={!revealed}>
      {revealed && <DuoSecretCard staticEffects={reduced} />}
    </div>
    {prompt && <div className="duo-secret-playback-prompt" role="status">
      <p>{prompt === "retry" ? "La lecture est interrompue. Relance la cinématique ou continue vers ta carte." : "La cinématique contient des mouvements rapides."}</p>
      <button type="button" onClick={() => retry.current()}>{prompt === "motion" ? "Lancer la cinématique" : "Relancer la cinématique"}</button>
    </div>}
    <button className="duo-secret-skip" type="button" onClick={finish}>{revealed ? "Continuer" : "Passer"}</button>
  </div>, document.body);
}
