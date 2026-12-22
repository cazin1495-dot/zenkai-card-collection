import { useEffect, useRef } from "react";
import "./izuku.css";

type Props = { staticEffects?: boolean; className?: string };

export function IzukuCard({ staticEffects = false, className = "" }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (staticEffects || !v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    void v.play()?.catch(() => {});
    return () => v.pause();
  }, [staticEffects]);
  if (staticEffects) return <img className={className} style={{width:"100%",height:"100%",objectFit:"contain"}} src="/secrets/izuku/card-static.png" alt="Izuku Midoriya" draggable={false} />;
  return <div className={"izuku-card-shell " + className}><div className="izuku-card-art"><video ref={video} className="izuku-card-loop" poster="/secrets/izuku/card-static.png" src="/secrets/izuku/card.mp4" autoPlay muted loop playsInline preload="auto" aria-label="Izuku Midoriya" /><img className="izuku-card-frame" src="/secrets/izuku/frame.webp" alt="" draggable={false} /><div className="izuku-card-name">Izuku Midoriya</div></div></div>;
}
