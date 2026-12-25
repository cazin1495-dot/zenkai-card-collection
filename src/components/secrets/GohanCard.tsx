import { useEffect, useRef, useState } from "react";
import "./gohan.css";

const base = "/secrets/gohan/";

/** V14 frame and approved artwork. */
export function GohanCard({ staticEffects = false }: { staticEffects?: boolean }) {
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
  return <div className="gohan-card-shell" data-gohan-card="v14">
    <div className="gohan-card-art">
      <img className="gohan-card-media" src={`${base}card-static.png`} alt="Gohan SSJ2" draggable={false} />
      {!still && <video ref={video} className="gohan-card-media" src={`${base}card.mp4`} poster={`${base}card-static.png`} muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onError={() => setFailed(true)} />}
    </div>
    {!still && <div aria-hidden className="gohan-card-aura" />}
  </div>;
}
