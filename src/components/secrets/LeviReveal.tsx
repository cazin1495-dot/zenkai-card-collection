import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LeviCard } from "./LeviCard";
import "./levi.css";

type Props = { soundEnabled: boolean; volume: number; onDone: () => void; manualReplay?: boolean };

/** V14 video and original soundtrack share a single native media clock. */
export function LeviReveal({ soundEnabled, volume, onDone, manualReplay = false }: Props) {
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
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, settled = false, attempt = 0;
    let timer: number | undefined;
    const clear = () => window.clearTimeout(timer);
    function settle() {
      if (disposed || settled || finished.current) return;
      settled = true; ++attempt; clear();
      v!.pause(); setPrompt(null); setRevealed(true);
    }
    function offer(reason: "motion" | "retry") {
      if (disposed || settled || finished.current) return;
      ++attempt; clear(); v!.pause(); setPrompt(reason);
    }
    function watchdog() {
      clear();
      if (!disposed && !settled && !finished.current) timer = window.setTimeout(() => offer("retry"), 8000);
    }
    function playing() { if (!disposed && !settled && !finished.current) { clear(); setPrompt(null); } }
    function start() {
      if (disposed || settled || finished.current) return;
      const token = ++attempt;
      setPrompt(null);
      v!.muted = !audible; v!.defaultMuted = !audible;
      v!.volume = audible ? Math.max(0, Math.min(1, volume)) : 0;
      watchdog();
      try { void v!.play()?.catch(() => { if (token === attempt) offer("retry"); }); }
      catch { if (token === attempt) offer("retry"); }
    }
    retry.current = () => {
      if (v.error) v.load();
      start(); // Synchronous click retains user activation on mobile.
    };
    function onMotion() {
      setReduced(motion.matches);
      if (motion.matches) settle();
    }
    const error = () => offer("retry");
    v.addEventListener("playing", playing);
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
      v.removeEventListener("waiting", watchdog);
      v.removeEventListener("stalled", watchdog);
      v.removeEventListener("ended", settle);
      v.removeEventListener("error", error);
      motion.removeEventListener("change", onMotion);
      v.pause(); document.body.style.overflow = previous;
    };
  }, [audible, volume, manualReplay]);
  return createPortal(<div className="levi-stage" data-layout={portrait ? "portrait" : "landscape"} role="dialog" aria-modal="true" aria-label="Révélation secrète">
    <video ref={video} className="levi-cinema" style={{ opacity: revealed || prompt ? 0 : 1 }} src={portrait ? "/secrets/levi/reveal-mobile.mp4" : "/secrets/levi/reveal.mp4"} muted={!audible} playsInline preload="auto" aria-hidden="true" />
    <div className="levi-reveal-card" style={{ opacity: revealed ? 1 : 0 }} aria-hidden={!revealed}>
      {revealed && <LeviCard staticEffects={reduced} />}
    </div>
    {prompt && <div className="levi-playback-prompt" role="status">
      <p>{prompt === "retry" ? "La lecture est interrompue. Relance la cinématique ou continue vers ta carte." : "La cinématique contient des mouvements rapides."}</p>
      <button type="button" onClick={() => retry.current()}>{prompt === "motion" ? "Lancer la cinématique" : "Relancer la cinématique"}</button>
    </div>}
    <button className="levi-skip" type="button" onClick={finish}>{revealed ? "Continuer" : "Passer"}</button>
  </div>, document.body);
}
