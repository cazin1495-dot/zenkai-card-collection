import { useEffect, useRef, useState } from "react";
import "./light.css";

const base = "/secrets/light/";

/** V8 frame and approved artwork. */
export function LightCard({ staticEffects = false }: { staticEffects?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  const still = staticEffects || reduced || failed;
  useEffect(() => {
    const v = video.current;
    if (!v || still) return;
    v.muted = true;
    v.defaultMuted = true;
    try { void v.play()?.catch(() => setFailed(true)); } catch { setFailed(true); }
    return () => v.pause();
  }, [still]);
  return <div className="light-card-shell" data-light-card="v8">
    <div className="light-card-art">
      <img className="light-card-media" src={`${base}card-static.png?v=8`} alt="Light Yagami" draggable={false} />
      {!still && <video ref={video} className="light-card-media" src={`${base}card.mp4?v=8`} poster={`${base}card-static.png?v=8`} muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onError={() => setFailed(true)} />}
    </div>
    {!still && <div aria-hidden className="light-card-aura" />}
  </div>;
}
