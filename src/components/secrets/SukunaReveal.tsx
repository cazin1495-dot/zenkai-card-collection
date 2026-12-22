import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { mountSukuna } from "./sukuna-engine.js";
import "./sukuna.css";

type Props = { onDone: () => void; soundEnabled: boolean; volume: number };
export function SukunaReveal({ onDone, soundEnabled, volume }: Props) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    return mountSukuna(root.current, soundEnabled, Math.max(0, Math.min(1, volume)));
  }, [soundEnabled, volume]);
  return createPortal(<div ref={root} className="sukuna-stage" role="dialog" aria-label="Révélation secrète">
    <canvas aria-hidden="true" />
    <video muted loop playsInline src="/secrets/sukuna/card.mp4?v=84ac48f" />
    <audio preload="auto" src="/secrets/sukuna/voice.mp3" />
    <div id="sub" /><div id="hint" hidden />
    <div id="controls" hidden><button type="button" onClick={onDone}>Continuer</button></div>
    <button className="sukuna-skip" type="button" onClick={onDone}>Passer</button>
  </div>, document.body);
}
