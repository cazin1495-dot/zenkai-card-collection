import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./bakugo.css";

type Props = { staticEffects?: boolean; className?: string };
const base = "/secrets/bakugo/";

export function BakugoCluster({ outside = false }: { outside?: boolean }) {
  return <div aria-hidden className={`bakugo-cluster${outside ? " bakugo-cluster-outside" : ""}`}>
    {Array.from({ length: 28 }, (_, i) => {
      const side = i % 4, pos = 8 + ((i * 37) % 84);
      const x = side === 0 ? 2 : side === 1 ? 98 : pos;
      const y = side === 2 ? 2 : side === 3 ? 98 : pos;
      return <span key={i} className={i % 3 === 0 ? "bakugo-cluster-star" : "bakugo-cluster-bubble"}
        style={{ left: `${x}%`, top: `${y}%`, "--size": `${2.5 + (i % 4) * .8}cqw`, "--delay": `${-(i * .173)}s`, "--duration": `${.75 + (i % 7) * .13}s` } as CSSProperties} />;
    })}
  </div>;
}

export function BakugoCard({ staticEffects = false, className = "" }: Props) {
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
  return <div className={`bakugo-card-shell ${className}`}>
    <div className="bakugo-card-art">
      <img className="bakugo-card-media" src={`${base}card-static.png`} alt={still ? "Katsuki Bakugo" : ""} draggable={false} />
      {!still && <><video ref={video} className="bakugo-card-media" src={`${base}card.mp4`} poster={`${base}card-static.png`} autoPlay muted loop playsInline preload="auto" aria-label="Katsuki Bakugo" onError={() => setFailed(true)} /><BakugoCluster /></>}
    </div>
  </div>;
}
