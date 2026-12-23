import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./vegetto.css";

type Props = { staticEffects?: boolean; className?: string };
const base = "/secrets/vegetto/";

export function VegettoAura({ outside = false }: { outside?: boolean }) {
  return <div aria-hidden className={`vegetto-aura${outside ? " vegetto-aura-outside" : ""}`}>
    <div className="vegetto-ki-ring" />
    {Array.from({ length: 28 }, (_, i) => {
      const side = i % 4, pos = 8 + ((i * 37) % 84);
      const x = side === 0 ? 2 : side === 1 ? 98 : pos;
      const y = side === 2 ? 2 : side === 3 ? 98 : pos;
      return <span key={i} className="vegetto-ki-spark"
        style={{ left: `${x}%`, top: `${y}%`, "--size": `${1.2 + (i % 5) * .6}cqw`, "--delay": `${-(i * .173)}s`, "--duration": `${.95 + (i % 7) * .16}s` } as CSSProperties} />;
    })}
    {outside && <svg className="vegetto-ki-arcs" viewBox="0 0 100 150" preserveAspectRatio="none" fill="none">
      <path d="M5 46 L1 38 7 28 3 19" />
      <path d="M95 114 L99 103 93 91 98 82" />
    </svg>}
  </div>;
}

export function VegettoCard({ staticEffects = false, className = "" }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const still = staticEffects || reduced || failed;
  useEffect(() => {
    const v = video.current;
    if (still || !v) return;
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    try { void v.play()?.catch(() => {}); } catch { /* poster remains visible */ }
    return () => v.pause();
  }, [still]);
  return <div className={`vegetto-card-shell ${className}`}>
    <div className="vegetto-card-art">
      <img className="vegetto-card-media" src={`${base}card-static.png`} alt={still ? "Vegetto Blue" : ""} draggable={false} />
      {!still && <><video ref={video} className="vegetto-card-media" src={`${base}card.mp4`} poster={`${base}card-static.png`} autoPlay muted loop playsInline preload="auto" aria-label="Vegetto Blue" onError={() => setFailed(true)} /><VegettoAura /></>}
    </div>
  </div>;
}
