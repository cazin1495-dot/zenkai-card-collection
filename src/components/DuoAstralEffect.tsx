import { useEffect, useRef } from "react";

const W = 250;
const H = 350;
const N = 240;
const PALETTE = {
  gold: ["#ffc23d", "#fff3b0"],
  cyan: ["#00bcff", "#a9f6ff"],
  blue: ["#326cff", "#b5ccff"],
  pink: ["#ff16b7", "#ffc3ee"],
  violet: ["#ad36ff", "#e4c7ff"],
} as const;
type Colors = (typeof PALETTE)[keyof typeof PALETTE];
type Particle = { x: number; y: number; life: number; age: number; vx: number; vy: number; r: number; phase: number; bright: number; colors: Colors };

/** Lien astral V5: the original Duo frame is rendered separately above this layer. */
export function DuoAstralEffect({ cardId }: { cardId: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof Path2D === "undefined" || typeof CanvasRenderingContext2D === "undefined") return;
    const c = canvas.getContext("2d");
    if (!c) return;
    const gojo = cardId === "duo-gojo-sukuna";
    let seed = 9382;
    let auraTime = 0;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    // The V5 mask is specific to the Gojo & Sukuna artwork. Other illustrations
    // use a conservative shared halo and a wider face-safe area until traced.
    const face = (x: number, y: number) => gojo
      ? ((x - 62) / 31) ** 2 + ((y - 112) / 33) ** 2 < 1.25 || ((x - 167) / 33) ** 2 + ((y - 67) / 34) ** 2 < 1.25
      : x > 32 && x < 218 && y > 25 && y < 150;

    function spawn(initial = false): Particle {
      let x: number, y: number;
      do {
        const edge = rnd() < .42;
        x = edge ? (rnd() < .5 ? 10 + rnd() * 40 : 200 + rnd() * 40) : 12 + rnd() * 226;
        y = 12 + rnd() * 326;
      } while (face(x, y));
      const life = 3 + rnd() * 3.8;
      const age = initial ? rnd() * life : 0;
      const ang = rnd() * Math.PI * 2;
      const vx = Math.cos(ang) * (3 + rnd() * 6);
      const vy = Math.sin(ang) * (3 + rnd() * 6) - 2;
      const r = rnd() < .24 ? 2.1 + rnd() * 1.1 : 1.2 + rnd() * 1.1;
      const phase = rnd() * Math.PI * 2;
      const bright = .9 + rnd() * .1;
      const roll = rnd();
      const colors = roll < .08 ? PALETTE.gold : x < W / 2
        ? (roll < .55 ? PALETTE.cyan : PALETTE.blue)
        : (roll < .55 ? PALETTE.pink : PALETTE.violet);
      return { x, y, life, age, vx, vy, r, phase, bright, colors };
    }
    const particles = Array.from({ length: N }, () => spawn(true));
    const silhouette = new Path2D(gojo ? "M10.55 358.4 L28.05 318.5 Q37.85 301 45.55 288.4 L44.15 278.6 Q46.25 259 53.95 245.7 L54.65 229.6 Q44.85 225.4 37.15 220.5 L17.55 230.3 L7.05 217.7 L7.75 200.9 L2.85 194.6 L13.35 182 L27.35 179.2 L41.35 186.9 L51.15 182 Q51.15 157.5 60.25 145.6 L56.05 141.4 L42.75 131.6 L35.75 118.3 L32.25 100.8 L20.35 93.1 L27.35 80.5 L23.15 74.9 L37.15 74.2 L33.65 66.5 L49.75 67.9 L56.05 58.1 L63.05 66.5 L74.95 61.6 L82.65 69.3 L95.25 63 L92.45 54.6 L99.45 49.7 L92.45 46.2 L107.15 39.9 L99.45 35.7 L115.55 30.1 L108.55 23.8 L127.45 26.6 L121.15 17.5 L140.75 21.7 L148.45 14 L158.95 27.3 L163.85 16.8 L172.25 34.3 L182.75 39.9 L179.95 50.4 L189.75 51.8 L187.65 61.6 L196.05 72.8 L191.15 83.3 L180.65 88.9 L185.55 98 L199.55 98.7 L200.95 112.7 L196.75 125.3 L212.85 137.9 L219.85 156.1 L231.05 167.3 L238.75 167.3 L247.85 181.3 L246.45 203 L236.65 216.3 L231.75 233.1 L235.95 248.5 L238.75 268.1 L234.55 291.9 L238.75 307.3 L233.15 319.9 L247.85 358.4 Z" :
      "M18 350 C25 317 16 255 18 178 S14 69 37 37 Q62 10 92 19 L125 33 Q153 9 188 19 Q235 29 234 95 L236 251 Q232 311 243 350 Z");
    const outside = new Path2D();
    outside.rect(0, 0, W, H);
    outside.addPath(silhouette);

    function gradient(ctx: CanvasRenderingContext2D, alpha = 1, light = false) {
      const g = ctx.createLinearGradient(0, 0, W, 0);
      const colors = light ? [[139,237,255],[67,164,255],[255,220,122],[255,119,216],[218,143,255]] : [[0,167,255],[49,85,255],[255,176,49],[255,0,155],[150,35,255]];
      const stops = [0,.36,.53,.70,1];
      colors.forEach((v, i) => g.addColorStop(stops[i]!, `rgba(${v.join(",")},${alpha})`));
      return g;
    }
    const halo = document.createElement("canvas");
    halo.width = 500;
    halo.height = 700;
    const hc = halo.getContext("2d");
    if (!hc) return;
    hc.scale(2, 2);
    hc.save();
    hc.clip(outside, "evenodd");
    hc.lineJoin = "round";
    hc.lineCap = "round";
    for (const [width, alpha, blur] of [[45,.32,12],[25,.39,6],[12,.66,3],[4,.95,1.3]] as const) {
      hc.filter = `blur(${blur * 2}px)`;
      hc.strokeStyle = gradient(hc, alpha, width === 4);
      hc.lineWidth = width;
      hc.stroke(silhouette);
    }
    hc.restore();

    const sprites = new Map<string, HTMLCanvasElement>();
    function sprite(colors: Colors) {
      const key = colors.join(",");
      const existing = sprites.get(key);
      if (existing) return existing;
      const im = document.createElement("canvas");
      im.width = im.height = 96;
      const ctx = im.getContext("2d");
      if (!ctx) return im;
      const g = ctx.createRadialGradient(48,48,0,48,48,46);
      g.addColorStop(0, colors[0]);
      g.addColorStop(.24, colors[0] + "b0");
      g.addColorStop(1, colors[0] + "00");
      ctx.globalAlpha = .92;
      ctx.fillStyle = g;
      ctx.fillRect(0,0,96,96);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors[1];
      ctx.beginPath();
      ctx.arc(48,48,12.1,0,Math.PI*2);
      ctx.fill();
      sprites.set(key, im);
      return im;
    }

    // Cache gradients in card coordinates (the canvas always has 2x resolution).
    c.setTransform(2,0,0,2,0,0);
    const baseGradient = gradient(c);
    const lightGradient = gradient(c, 1, true);
    function drawAura(ctx: CanvasRenderingContext2D) {
      const t = auraTime;
      ctx.save();
      ctx.globalAlpha = .80 + .20 * Math.sin(t * 1.65);
      ctx.drawImage(halo,0,0,W,H);
      ctx.restore();
      ctx.save();
      ctx.clip(outside, "evenodd");
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const [w, light, alpha, pattern, offset] of [
        [18,false,.16,[42,31,16,24],-t*24],
        [8,false,.44,[34,70,12,29],-t*38],
        [2.5,true,.87,[15,88,5,37],-t*38],
        [3.5,true,.70,[6,19,24,46],t*27],
      ] as [number, boolean, number, number[], number][]) {
        ctx.strokeStyle = light ? lightGradient : baseGradient;
        ctx.lineWidth = w;
        ctx.globalAlpha = alpha;
        ctx.setLineDash(pattern);
        ctx.lineDashOffset = offset;
        ctx.stroke(silhouette);
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = .48 + .18 * Math.sin(t * 2);
      ctx.strokeStyle = lightGradient;
      ctx.lineWidth = .85;
      ctx.lineJoin = "round";
      ctx.stroke(silhouette);
      ctx.restore();
      // Soft gold junction, below the face-safe region.
      ctx.save();
      const x = 135, y = 177, rad = 23 + 4 * Math.sin(t * 2);
      const g = ctx.createRadialGradient(x,y,0,x,y,rad);
      g.addColorStop(0,"rgba(255,230,155,.22)");
      g.addColorStop(.4,"rgba(255,164,58,.14)");
      g.addColorStop(1,"rgba(255,164,58,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x-rad,y-rad,2*rad,2*rad);
      ctx.restore();
    }
    function draw(ctx: CanvasRenderingContext2D) {
      ctx.setTransform(2,0,0,2,0,0);
      ctx.clearRect(0,0,W,H);
      drawAura(ctx);
      for (const p of particles) {
        if (face(p.x,p.y) || p.x < 5 || p.x > 245 || p.y < 5 || p.y > 345) continue;
        const q = p.age / p.life;
        const edge = Math.min(1,(p.x-5)/10,(245-p.x)/10,(p.y-5)/10,(345-p.y)/10);
        const a = Math.pow(Math.sin(Math.PI*q),.45)*p.bright*edge;
        if (a <= 0) continue;
        const size = p.r*(.88+.12*Math.sin(p.phase+p.age*2))*7.9;
        ctx.globalAlpha = a;
        ctx.drawImage(sprite(p.colors),p.x-size/2,p.y-size/2,size,size);
      }
      ctx.globalAlpha = 1;
    }
    function update(dt: number) {
      auraTime += dt;
      particles.forEach((p, i) => {
        p.age += dt;
        if (p.age >= p.life) { particles[i] = spawn(); return; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      });
    }

    let frame = 0;
    let last = 0;
    let visible = typeof IntersectionObserver === "undefined";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (now: number) => {
      frame = 0;
      if (!visible || reduced.matches || document.hidden) return;
      // Cap the drawing rate at ~30 fps to avoid overloading a full card grid.
      if (!last || now - last >= 1000 / 30 - 2) {
        update(last ? Math.min(.06,(now-last)/1000) : 0);
        draw(c);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (visible && !document.hidden) {
        draw(c);
        if (!reduced.matches) frame = requestAnimationFrame(tick);
      }
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      restart();
    }) : undefined;
    observer?.observe(canvas);
    reduced.addEventListener?.("change", restart);
    document.addEventListener("visibilitychange", restart);
    restart();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      reduced.removeEventListener?.("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [cardId]);

  return <canvas ref={ref} width={500} height={700} aria-hidden="true"
    className="duo-astral-effect pointer-events-none absolute inset-0 z-[9] size-full" />;
}
