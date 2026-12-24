import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { playZenkaiSound, unlockZenkaiAudio } from "@/lib/sfx";
import "./secret-seal-opening.css";

export const SECRET_SEAL_RELEASE_MS = 4800;
const ART = "/seals/secret.webp";

/** Presentation only: cards and receipt are already committed by Supabase. */
export function SecretSealOpening({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<"ready" | "release" | "cards">("ready");
  const started = useRef(false);
  useEffect(() => {
    if (stage !== "release") return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => setStage("cards");
    const change = (event: MediaQueryListEvent) => { if (event.matches) finish(); };
    const timer = window.setTimeout(finish, SECRET_SEAL_RELEASE_MS);
    motion.addEventListener("change", change);
    if (motion.matches) finish();
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", change);
    };
  }, [stage]);

  function release() {
    if (started.current) return;
    started.current = true;
    unlockZenkaiAudio();
    playZenkaiSound("pack");
    setStage(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "cards" : "release");
  }

  if (stage === "cards") return <>{children}</>;

  return (
    <section className="secret-seal-scene" data-stage={stage} aria-label="Activation du Sceau Secret">
      <div className="secret-seal-aura" aria-hidden="true" />
      <div className="secret-seal-ring secret-seal-ring-outer" aria-hidden="true" />
      <div className="secret-seal-ring secret-seal-ring-inner" aria-hidden="true" />
      <div className="secret-seal-particles" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{
          "--angle": `${i * 137.508}deg`, "--distance": `${60 + (i % 7) * 7}%`,
          "--delay": `${-(i % 9) * 0.21}s`, "--size": `${2 + i % 3}px`,
        } as CSSProperties} />)}
      </div>
      <div className="secret-seal-content">
        <p className="secret-seal-eyebrow">ZENKAI · RELIQUE INTERDITE</p>
        <div className="secret-seal-art">
          <img src={ART} alt="Sceau Secret de Zenkai" width={1254} height={1254} draggable={false} />
          <div className="secret-seal-energy" aria-hidden="true" />
        </div>
        {stage === "ready" ? <>
          <p className="secret-seal-message">Une puissance interdite attend d’être libérée.</p>
          <button type="button" className="secret-seal-activate" onClick={release}>Libérer le sceau</button>
          <p className="secret-seal-hint">5 cartes · Une secrète garantie</p>
        </> : <>
          <p className="secret-seal-message" role="status">Le sceau se brise…</p>
          <button type="button" className="secret-seal-skip" onClick={() => setStage("cards")}>Passer l’introduction</button>
        </>}
      </div>
      <div className="secret-seal-veil" aria-hidden="true" />
    </section>
  );
}
