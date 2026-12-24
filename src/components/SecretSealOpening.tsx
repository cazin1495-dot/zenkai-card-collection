import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { unlockZenkaiAudio } from "@/lib/sfx";
import "./secret-seal-opening.css";
import "./seal-dragon-v4.css";
import { DragonBreath } from "./DragonBreathV4";
import { createSealMusic } from "./seal-music-v6";

export const SECRET_SEAL_RELEASE_MS = 4800;
const ART = "/seals/secret.webp";
export const SECRET_SEAL_THEME = "/seals/theme-dragon-v2.m4a";
const DEFAULT_CUE = 0; // The approved 21.8 s cue is now the physical start of the asset.

/** Presentation only: cards and receipt are already committed by Supabase. */
export function SecretSealOpening({ children, audioRef }: { children: (onSecretCinematicChange: (active: boolean) => void) => ReactNode; audioRef?: RefObject<HTMLAudioElement | null> }) {
  const [stage, setStage] = useState<"ready" | "release" | "cards">("ready");
  const started = useRef(false);
  const localTheme = useRef<HTMLAudioElement>(null);
  const theme = audioRef ?? localTheme;
  const music = useRef<ReturnType<typeof createSealMusic> | null>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!theme.current) return;
    const controller = createSealMusic(theme.current, setBlocked);
    music.current = controller;
    const retry = () => controller.retry();
    window.addEventListener("pointerdown", retry, true);
    window.addEventListener("keydown", retry, true);
    return () => {
      window.removeEventListener("pointerdown", retry, true);
      window.removeEventListener("keydown", retry, true);
      controller.dispose();
      music.current = null;
    };
  }, [theme]);
  useEffect(() => { music.current?.setCue(DEFAULT_CUE); }, [theme]);
  const secretChange = useCallback((active: boolean) => { music.current?.setSecret(active); }, []);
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
    music.current?.begin(DEFAULT_CUE);
    setStage(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "cards" : "release");
  }

  return <>
    {!audioRef && <audio ref={localTheme} src={SECRET_SEAL_THEME} preload="auto" aria-hidden="true" hidden />}
    {stage === "cards" ? <div className="flex w-full flex-col items-center">
      {blocked && <button type="button" className="secret-seal-skip" onClick={() => music.current?.retry()}>Relancer la musique</button>}
      {children(secretChange)}
    </div> : <section className="secret-seal-scene secret-seal-dragon-v4" data-stage={stage} aria-label="Activation du Sceau Secret">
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
        <div className="secret-seal-art" ref={artRef}>
          <img src={ART} alt="Sceau Secret de Zenkai" width={1254} height={1254} draggable={false} />
          <div className="secret-seal-energy" aria-hidden="true" />
        </div>
        {stage === "ready" ? <>
          <p className="secret-seal-message">Une puissance interdite attend d’être libérée.</p>
          <button type="button" className="secret-seal-activate" onClick={release}>Libérer le sceau</button>
          <p className="secret-seal-hint">5 cartes · Une secrète garantie</p>
        </> : <>
          <p className="secret-seal-message" role="status">{"Le souffle du dragon consume le sceau…"}</p>
        </>}
      </div>
      {stage === "release" && <DragonBreath target={artRef} />}
      <div className="secret-seal-veil" aria-hidden="true" />
      {stage === "release" && <button type="button" className="secret-seal-skip dragon-skip" onClick={() => setStage("cards")}>Passer l’introduction</button>}
    </section>}
  </>;
}
