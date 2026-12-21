import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuffyCard } from "./LuffyCard";
import { mountLuffy } from "./luffy-engine.js";
import "./luffy-reveal.css";

type Props = { soundEnabled: boolean; volume: number; onDone: () => void };

export function LuffyReveal({ soundEnabled, volume, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  const settings = useRef({ soundEnabled, volume });
  const completed = useRef(false);
  const [revealed, setRevealed] = useState(false);
  done.current = onDone;
  useEffect(() => {
    if (!revealed || !root.current) return;
    for (const video of root.current.querySelectorAll<HTMLVideoElement>(".luffy-reveal-card video")) {
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      void video.play().catch(() => {});
    }
  }, [revealed]);
  function finish() {
    if (completed.current) return;
    completed.current = true;
    done.current();
  }
  useEffect(() => {
    if (!root.current) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const cleanup = mountLuffy(root.current, settings.current.soundEnabled, settings.current.volume, () => setRevealed(true), finish);
    return () => { cleanup(); document.body.style.overflow = previousOverflow; };
  }, []);
  return createPortal(
    <div ref={root} className="luffy-reveal-stage" role="dialog" aria-modal="true" aria-label="Revelation secrete">
      <div className="luffy-reveal-world">
        <div className="luffy-reveal-moon" aria-hidden />
        <div className="luffy-reveal-pulse" aria-hidden />
        <canvas className="luffy-reveal-clouds" aria-hidden />
        <div className="luffy-reveal-card" style={{ display: "block", opacity: revealed ? 1 : 0 }} aria-hidden={!revealed}><LuffyCard /></div>
        <div className="luffy-reveal-flash" aria-hidden />
        <div className="luffy-reveal-subtitle" />
      </div>
      <button type="button" className="luffy-reveal-skip" onClick={finish}>Passer</button>
    </div>, document.body
  );
}
