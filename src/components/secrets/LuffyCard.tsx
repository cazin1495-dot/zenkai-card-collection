import { useEffect, useRef } from "react";
import { mountLuffyHaki } from "./luffy-haki.js";
import "./luffy.css";

type Props = { staticEffects?: boolean; className?: string };

export function LuffyCard({ staticEffects = false, className = "" }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (staticEffects || !canvas.current) return;
    return mountLuffyHaki(canvas.current);
  }, [staticEffects]);
  if (staticEffects) return <img className={className} style={{ width: "100%", height: "100%", objectFit: "contain" }} src="/secrets/luffy/card-static.png" alt="Carte Secrete" draggable={false} />;
  return (
    <div className={"luffy-card-shell " + className}>
      <div className="luffy-card-art">
        <video className="luffy-card-backdrop" src="/secrets/luffy/card.mp4" preload="auto" autoPlay muted loop playsInline aria-hidden />
        <video className="luffy-card-loop" poster="/secrets/luffy/card-static.png" src="/secrets/luffy/card.mp4" preload="auto" autoPlay muted loop playsInline aria-label="Carte Secrete animee" />
        <img className="luffy-cosmic-frame" src="/secrets/luffy/frame.png" alt="" draggable={false} />
        <canvas ref={canvas} className="luffy-haki" aria-hidden />
      </div>
    </div>
  );
}
