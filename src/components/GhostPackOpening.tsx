import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CardReveal } from "@/components/CardReveal";
import type { PulledCard } from "@/lib/cards";
import "./ghost-pack.css";
import { createGhostMusic } from "@/lib/ghost-pack-music";

export const GHOST_CINEMATIC_MS = 15000;
const ART = "/ghost-pack/booster.svg";
const BACK = "/ghost-pack/card-back-corrupted-v2.webp";
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function rise(t: number, a: number, b: number) {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
}
const dust = Array.from({ length: 110 }, (_, i) => ({
  a: i * 2.39996, r: .12 + ((i * 37) % 100) / 170, s: .4 + (i % 5) * .24,
}));

// V5 dimensional rift and particles; no game logic or random reward generation.
function Rift({ active }: { active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active || !canvas.current) return;
    const el = canvas.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    let ctx: CanvasRenderingContext2D | null;
    try { ctx = el.getContext("2d"); } catch { return; }
    if (!ctx) return;
    const context = ctx;
    let frame = 0;
    let w = 0, h = 0;
    const resize = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = el.clientWidth; h = el.clientHeight;
      el.width = Math.round(w * d); el.height = Math.round(h * d);
      context.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    const start = performance.now();
    function draw(now: number) {
      const t = Math.min(15, (now - start) / 1000);
      const x = w / 2, y = h * .43, S = Math.min(w, h);
      const p = rise(t, 6, 8.4) * (1 - rise(t, 10.8, 12.5));
      const a = rise(t, 5.8, 9.5);
      context.clearRect(0, 0, w, h);
      if (S > 0) {
        const g = context.createRadialGradient(x, y, 0, x, y, S * .69);
        g.addColorStop(0, `rgba(97,64,151,${a * .23})`);
        g.addColorStop(1, "transparent");
        context.fillStyle = g; context.fillRect(0, 0, w, h);
        for (const d of dust) {
          const an = d.a + t * .13, r = S * d.r;
          context.fillStyle = `rgba(216,202,245,${a * (.2 + .22 * Math.sin(d.a + t) ** 2)})`;
          context.beginPath(); context.arc(x + Math.cos(an) * r, y + Math.sin(an) * r, d.s, 0, 7); context.fill();
        }
        if (p > .002) {
          const hh = S * .42 * p, ww = S * .16 * p;
          context.beginPath();
          for (const side of [-1, 1]) for (let k = 0; k <= 70; k++) {
            const u = side < 0 ? k / 70 : 1 - k / 70;
            const yy = y + (u - .5) * hh * 1.7;
            const xx = x + side * Math.sin(u * Math.PI) * ww + Math.sin(u * 29 + t) * ww * .17;
            if (side < 0 && k === 0) context.moveTo(xx, yy); else context.lineTo(xx, yy);
          }
          context.closePath(); context.fillStyle = "#010106"; context.fill();
          context.shadowColor = "#ad95f5"; context.shadowBlur = 22;
          context.strokeStyle = "#bba8ec"; context.lineWidth = 3 * p; context.stroke();
          context.shadowBlur = 0; context.strokeStyle = "#eee6ff"; context.lineWidth = 1; context.stroke();
        }
      }
      if (t < 15) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); };
  }, [active]);
  return <canvas ref={canvas} className="ghost-rift-canvas" aria-hidden="true" />;
}

export function GhostPackOpening({ cards, onDone, onSecretCinematicChange, awakening = false }: { cards: PulledCard[]; onDone: () => void; onSecretCinematicChange?: ((active: boolean) => void) | undefined; awakening?: boolean }) {
  const [phase, setPhase] = useState<"cinema" | "pack" | "cards">("cinema");
  const completed = useRef(false);
  const music = useRef<ReturnType<typeof createGhostMusic> | null>(null);
  const [musicBlocked, setMusicBlocked] = useState(false);
  useEffect(() => {
    if (awakening) return; // Keep Overtaken as the only pack theme.
    const controller = createGhostMusic(setMusicBlocked);
    music.current = controller;
    controller.prepare();
    const timer = window.setTimeout(() => controller.begin(), 2000);
    const retry = () => controller.retry();
    window.addEventListener("pointerdown", retry, true);
    window.addEventListener("keydown", retry, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", retry, true);
      window.removeEventListener("keydown", retry, true);
      controller.dispose(); music.current = null;
    };
  }, [awakening]);
  useEffect(() => {
    if (phase !== "cinema") music.current?.begin();
  }, [phase]);
  const secretChange = (active: boolean) => {
    music.current?.setSecret(active);
    onSecretCinematicChange?.(active);
  };
  const retryMusic = musicBlocked ? <button type="button" className="ghost-music-retry" onClick={() => music.current?.retry()}>Relancer la musique</button> : null;

  useEffect(() => {
    if (phase !== "cinema") return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => setPhase(current => current === "cinema" ? "pack" : current);
    if (motion.matches) { finish(); return; }
    const changed = (event: MediaQueryListEvent) => { if (event.matches) finish(); };
    motion.addEventListener("change", changed);
    const timer = window.setTimeout(finish, GHOST_CINEMATIC_MS);
    return () => { window.clearTimeout(timer); motion.removeEventListener("change", changed); };
  }, [phase]);
  const finish = () => {
    if (completed.current) return;
    completed.current = true;
    music.current?.end();
    onDone();
  };
  if (phase === "cards") return (
    <div className="ghost-card-stage">
      {retryMusic}
      <header className="ghost-reveal-heading"><strong>GHOST PACK</strong><small>CORRUPTED EDITION</small></header>
      <CardReveal cards={cards} onDone={finish} ghostPack completionLabel={awakening ? "Continuer l’ouverture" : "Voir le récapitulatif"} transcendanceGuaranteed onSecretCinematicChange={secretChange}
        transcendRateNote="GHOST PACK" backTheme={{ image: BACK }} />
    </div>
  );
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="ghost-opening-overlay" data-ghost-phase={phase}>
      <section className="ghost-opening-stage" aria-label="Apparition du Ghost Pack">
        <Rift active={phase === "cinema"} />
        {retryMusic}
        {phase === "cinema" ? <>
          <div className="ghost-v5-recap" aria-hidden="true"><small>ZENKAI — 10 / 10</small><h2>{awakening ? "Révélations restantes" : "50 cartes obtenues"}</h2><p>{awakening ? "L’ouverture continue." : "Ouverture terminée."}</p></div>
          <div className="ghost-v5-signal" aria-hidden="true">11 / 10<small>SIGNAL INCONNU DÉTECTÉ</small></div>
          <div className="ghost-v5-whisper" aria-hidden="true"><span lang="ja">まだ終わっていない。</span><p>L'ouverture n'est pas terminée.</p></div>
          <img className="ghost-v5-materialize" src={ART} alt="" />
          <div className="ghost-v5-title" aria-hidden="true">GHOST PACK<small>CORRUPTED EDITION</small></div>
          <div className="ghost-v5-progress" aria-hidden="true" />
          <button type="button" className="ghost-skip-intro" onClick={() => setPhase("pack")}>Passer l'apparition</button>
        </> : <div className="ghost-v5-pack">
          <small>11 / 10 — ANOMALIE</small>
          <button type="button" className="ghost-pack-art-button" aria-label="Ouvrir le Ghost Pack" onClick={() => setPhase("cards")}><img src={ART} alt="" /></button>
          <h2>GHOST PACK</h2><p>CORRUPTED EDITION</p>
          <button type="button" className="ghost-open-action" onClick={() => setPhase("cards")}>Ouvrir le booster</button>
        </div>}
      </section>
    </div>, document.body,
  );
}
