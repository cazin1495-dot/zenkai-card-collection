import { useEffect, useRef, useState } from "react";
import "./duo-secret.css";

const base = "/secrets/izuku-katsuki-duo/";

/** V17 frame and approved artwork. */
export function DuoSecretCard({ staticEffects = false }: { staticEffects?: boolean }) {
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
  return <div className="duo-secret-card-shell" data-duo-secret-card="v17">
    <div className="duo-secret-card-art">
      <img className="duo-secret-card-media" src={`${base}card-static.png?v=17`} alt="Izuku & Katsuki" draggable={false} />
      {!still && <video ref={video} className="duo-secret-card-media" src={`${base}card.mp4?v=17`} poster={`${base}card-static.png?v=17`} muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onError={() => setFailed(true)} />}
    </div>
    {!still && <div aria-hidden className="duo-secret-card-aura" />}
  </div>;
}
