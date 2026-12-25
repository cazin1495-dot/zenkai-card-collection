import { useEffect, useRef, useState } from "react";
import "./levi.css";

const base = "/secrets/levi/";

/** The V14 card already contains the exclusive Ackerman frame and aura. */
export function LeviCard({ staticEffects = false }: { staticEffects?: boolean }) {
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
  return <div className="levi-card-shell" data-levi-card="v14">
    <div className="levi-card-art">
      <img className="levi-card-media" src={`${base}card-static.png?v=18`} alt="Levi Ackerman" draggable={false} />
      {!still && <video ref={video} className="levi-card-media" src={`${base}card.mp4?v=18`} poster={`${base}card-static.png?v=18`} muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onError={() => setFailed(true)} />}
    </div>
  </div>;
}
