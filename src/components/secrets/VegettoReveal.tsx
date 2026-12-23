import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getZenkaiAudioContext } from "@/lib/sfx";
import { VegettoCard, VegettoAura } from "./VegettoCard";
import "./vegetto.css";

type Props = { soundEnabled: boolean; volume: number; onDone: () => void };

// The approved V16 is the visual master. Audio follows the media clock,
// including stalls, rather than a separate wall clock.
// V16 has a dedicated portrait master; choose the layout once per replay.
export function VegettoReveal({ soundEnabled, volume, onDone }: Props) {
  const [portrait] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-aspect-ratio: 1/1)").matches);
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onDone);
  const finished = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const [reduced, setReduced] = useState(false);
  done.current = onDone;
  const finish = () => { if (!finished.current) { finished.current = true; done.current(); } };

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const abort = new AbortController();
    let disposed = false, settled = false, playing = false;
    let ctx: AudioContext | null = null, buffer: AudioBuffer | undefined;
    let source: AudioBufferSourceNode | undefined, gain: GainNode | undefined;
    let audioStart = 0, mediaStart = 0;
    let loadTimer: number | undefined, stallTimer: number | undefined, syncTimer: number | undefined;
    function stopVoice() {
      try { source?.stop(); } catch { /* already ended */ }
      source?.disconnect(); gain?.disconnect(); source = undefined; gain = undefined;
    }
    function startVoice() {
      stopVoice();
      if (disposed || settled || !playing || !ctx || ctx.state !== "running" || !buffer || v!.currentTime >= buffer.duration) return;
      try {
        source = ctx.createBufferSource(); gain = ctx.createGain();
        source.buffer = buffer; gain.gain.value = Math.max(0, Math.min(1, volume));
        source.connect(gain).connect(ctx.destination);
        audioStart = ctx.currentTime; mediaStart = v!.currentTime;
        source.start(audioStart, mediaStart);
      } catch { stopVoice(); }
    }
    function clearStall() { window.clearTimeout(stallTimer); }
    function settle() {
      if (disposed || settled) return;
      settled = true; playing = false; stopVoice(); clearStall();
      window.clearTimeout(loadTimer); window.clearInterval(syncTimer);
      abort.abort(); v!.pause(); setRevealed(true);
    }
    function waiting() {
      if (disposed || settled) return;
      playing = false; stopVoice(); clearStall();
      if (!settled && !disposed) stallTimer = window.setTimeout(settle, 5000);
    }
    function onPlaying() {
      if (disposed || settled) return;
      playing = true; clearStall(); startVoice();
    }
    function onMotion() { if (motion.matches) { setReduced(true); settle(); } }
    v.addEventListener("playing", onPlaying);
    v.addEventListener("waiting", waiting);
    v.addEventListener("pause", waiting);
    v.addEventListener("seeking", waiting);
    v.addEventListener("ended", settle);
    v.addEventListener("error", settle);
    motion.addEventListener("change", onMotion);
    async function begin() {
      if (motion.matches) { onMotion(); return; }
      if (soundEnabled && Number.isFinite(volume) && volume > 0) {
        try {
          ctx = getZenkaiAudioContext();
          const audio = ctx;
          if (audio) {
            buffer = await Promise.race([
              (async () => {
                const response = await fetch("/secrets/vegetto/voice.m4a", { signal: abort.signal });
                if (!response.ok) throw new Error("Vegetto audio unavailable");
                return audio.decodeAudioData(await response.arrayBuffer());
              })(),
              new Promise<never>((_, reject) => { loadTimer = window.setTimeout(() => { abort.abort(); reject(new Error("Vegetto audio timeout")); }, 5000); }),
            ]);
          }
        } catch { /* cinematic remains available without audio */ }
        finally { window.clearTimeout(loadTimer); }
      }
      if (disposed || settled) return;
      v!.muted = true; v!.defaultMuted = true; v!.playsInline = true;
      waiting();
      try { await v!.play(); } catch { settle(); }
    }
    syncTimer = window.setInterval(() => {
      if (!playing || settled || !ctx || !buffer) return;
      if (v.currentTime >= buffer.duration) { stopVoice(); return; }
      if (ctx.state !== "running") { stopVoice(); return; }
      if (!source || Math.abs(v.currentTime - (mediaStart + ctx.currentTime - audioStart)) > .18) startVoice();
    }, 250);
    void begin();
    return () => {
      disposed = true; settled = true; abort.abort(); stopVoice(); clearStall();
      window.clearTimeout(loadTimer); window.clearInterval(syncTimer);
      v.removeEventListener("playing", onPlaying); v.removeEventListener("waiting", waiting);
      v.removeEventListener("pause", waiting); v.removeEventListener("seeking", waiting);
      v.removeEventListener("ended", settle); v.removeEventListener("error", settle);
      motion.removeEventListener("change", onMotion); v.pause(); document.body.style.overflow = previous;
    };
  }, [soundEnabled, volume]);

  return createPortal(<div className="vegetto-stage" data-layout={portrait ? "portrait" : "landscape"} role="dialog" aria-modal="true" aria-label="Révélation secrète">
    <video ref={video} className="vegetto-cinema" style={{ opacity: revealed ? 0 : 1 }} src={portrait ? "/secrets/vegetto/reveal-mobile.mp4" : "/secrets/vegetto/reveal.mp4"} muted playsInline preload="auto" aria-hidden />
    <div className="vegetto-reveal-card" style={{ opacity: revealed ? 1 : 0 }} aria-hidden={!revealed}>
      {revealed && <><VegettoCard staticEffects={reduced} />{!reduced && <VegettoAura outside />}</>}
    </div>
    <button className="vegetto-skip" type="button" onClick={finish}>{revealed ? "Continuer" : "Passer"}</button>
  </div>, document.body);
}
