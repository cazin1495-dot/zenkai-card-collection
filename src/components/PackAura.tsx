import { useEffect, useRef } from "react";

const W = 440;
const H = 480;
const TAU = Math.PI * 2;

function randomGenerator() {
  let seed = 1951;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function PackAura({
  tearing,
  ultimate = false,
  manga = false,
}: {
  tearing: boolean;
  ultimate?: boolean;
  manga?: boolean;
}) {
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const tearingRef = useRef(tearing);

  useEffect(() => {
    tearingRef.current = tearing;
  }, [tearing]);

  useEffect(() => {
    if (typeof CanvasRenderingContext2D === "undefined") return;
    const back = backRef.current?.getContext("2d");
    const front = frontRef.current?.getContext("2d");
    if (!back || !front) return;

    const random = randomGenerator();
    const rgb = manga ? "168,85,247" : ultimate ? "255,191,85" : "75,166,255";
    const core = manga ? "255,255,255" : ultimate ? "255,239,190" : "210,242,255";
    const smokeRGB: [number, number, number] = manga ? [125, 45, 205] : ultimate ? [175, 95, 220] : [45, 115, 255];

    const smoke = document.createElement("canvas");
    smoke.width = smoke.height = 96;
    const sc = smoke.getContext("2d");
    if (!sc) return;

    const grids = [5, 9, 17, 33].map(n => ({
      n,
      values: Array.from({ length: n * n }, random),
    }));

    const smooth = (v: number) => v * v * (3 - 2 * v);

    function noise(x: number, y: number, grid: typeof grids[number]) {
      const u = x * (grid.n - 1);
      const v = y * (grid.n - 1);
      const i = Math.min(grid.n - 2, Math.floor(u));
      const j = Math.min(grid.n - 2, Math.floor(v));
      const fx = smooth(u - i);
      const fy = smooth(v - j);
      const a = (grid.values[j * grid.n + i] ?? 0) * (1 - fx)
        + (grid.values[j * grid.n + i + 1] ?? 0) * fx;
      const b = (grid.values[(j + 1) * grid.n + i] ?? 0) * (1 - fx)
        + (grid.values[(j + 1) * grid.n + i + 1] ?? 0) * fx;
      return a * (1 - fy) + b * fy;
    }

    const texture = sc.createImageData(96, 96);

    for (let y = 0; y < 96; y++) {
      for (let x = 0; x < 96; x++) {
        const u = x / 95;
        const v = y / 95;
        const distance = Math.hypot(u - .5, v - .5) * 2;
        const n = grids.reduce(
          (sum, grid, i) => sum + noise(u, v, grid) * ([.5, .27, .15, .08][i] ?? 0),
          0,
        );
        const k = (y * 96 + x) * 4;
        texture.data[k] = smokeRGB[0] + n * 65;
        texture.data[k + 1] = smokeRGB[1] + n * 65;
        texture.data[k + 2] = smokeRGB[2];
        texture.data[k + 3] =
          255 * Math.max(0, 1 - distance) * Math.pow(n, 1.8);
      }
    }

    sc.putImageData(texture, 0, 0);

    const plumes = Array.from({ length: 44 }, () => ({
      phase: random(),
      angle: random() * TAU,
      speed: .15 + random() * .22,
      size: 85 + random() * 100,
      spin: (random() - .5) * 2,
    }));

    const sparks = Array.from({ length: 110 }, () => ({
      phase: random(),
      angle: random() * TAU,
      speed: .2 + random() * .65,
      radius: 25 + random() * 75,
      size: .4 + random() * 1.8,
    }));

    function draw(
      ctx: CanvasRenderingContext2D,
      t: number,
      foreground: boolean,
      burst: number,
      intensity: number,
    ) {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const cx = W / 2;
      const cy = H / 2;

      if (!foreground) {
        const halo = ctx.createRadialGradient(cx, cy, 30, cx, cy, 215);
        halo.addColorStop(0, "rgba(" + rgb + "," + intensity * .24 + ")");
        halo.addColorStop(.55, "rgba(" + rgb + "," + intensity * .14 + ")");
        halo.addColorStop(1, "rgba(" + rgb + ",0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, W, H);
      }

      for (const p of plumes) {
        const k = (p.phase + t * p.speed) % 1;
        const angle = p.angle + t * .42;
        if ((Math.sin(angle) > 0) !== foreground) continue;
        const radius = 95 + k * 48 + burst * 30;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + 155 - k * 310 + Math.sin(angle) * 32;
        const size = p.size * (.75 + k * .8);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.spin * t + p.angle);
        ctx.globalAlpha = Math.sin(k * Math.PI)
          * intensity * (foreground ? .45 : .95);
        ctx.drawImage(smoke, -size / 2, -size / 2, size, size * 1.35);
        ctx.restore();
      }

      for (let j = 0; j < 9; j++) {
        for (let pass = 0; pass < 3; pass++) {
          ctx.beginPath();
          let drawing = false;
          for (let i = 0; i <= 64; i++) {
            const u = i / 64;
            const angle = j * .93 + u * 5.7 - t * 1.4;
            const z = Math.sin(angle);
            if ((z > 0) !== foreground) {
              drawing = false;
              continue;
            }
            const radius = 106 + 12 * Math.sin(u * 18 + t * 2 + j)
              + burst * 26;
            const x = cx + Math.cos(angle) * radius;
            const y = cy + 164 - u * 328 + z * 22;
            if (drawing) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
            drawing = true;
          }
          ctx.lineWidth = ([15, 4, .9][pass] ?? 1);
          ctx.strokeStyle = "rgba(" + (pass === 2 ? core : rgb)
            + "," + intensity * ([.055, .15, .38][pass] ?? 0) + ")";
          ctx.stroke();
        }
      }

      for (const p of sparks) {
        const k = (p.phase + t * p.speed) % 1;
        const angle = p.angle + t * .65;
        if ((Math.sin(angle) > 0) !== foreground) continue;
        const radius = 94 + p.radius * k + burst * 35;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + 180 - k * 360 + Math.sin(angle) * 24;
        const a = Math.sin(k * Math.PI) * intensity;
        ctx.strokeStyle = "rgba(" + rgb + "," + a * .5 + ")";
        ctx.lineWidth = p.size * .6;
        ctx.beginPath();
        ctx.moveTo(x, y + 7);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = "rgba(" + core + "," + a + ")";
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, TAU);
        ctx.fill();
      }

      if (foreground) {
        for (let j = 0; j < 4; j++) {
          const angle = j * TAU / 4 + t * .55;
          ctx.beginPath();

          for (let i = 0; i <= 9; i++) {
            const k = i / 9;
            const r = 100 + k * (50 + burst * 25);
            const x = cx + Math.cos(angle) * r
              + Math.sin(t * 15 + i * 8 + j) * 9 * Math.sin(k * Math.PI);
            const y = cy + Math.sin(angle) * r
              + Math.cos(t * 13 + i * 11) * 9 * Math.sin(k * Math.PI);

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          ctx.strokeStyle = "rgba(" + rgb + "," + intensity * .15 + ")";
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.strokeStyle = "rgba(" + core + "," + intensity * .65 + ")";
          ctx.lineWidth = .9;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    let frame = 0;
    let last = -Infinity;
    let tearAt: number | null = null;
    const start = performance.now();

    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    );

    function render(now: number) {
      const t = (now - start) / 1000;

      if (tearingRef.current && tearAt === null) tearAt = now;
      if (!tearingRef.current) tearAt = null;

      const burst = tearAt === null ? 0
        : Math.exp(-(now - tearAt) / 240);

      if (now - last >= 1000 / 30) {
        last = now;
        const intensity = Math.min(1, .7 + t * .19);
        draw(back!, t, false, burst, intensity);
        draw(front!, t, true, burst, intensity);
      }

      frame = requestAnimationFrame(render);
    }

    function restart() {
      cancelAnimationFrame(frame);
      back!.clearRect(0, 0, W, H);
      front!.clearRect(0, 0, W, H);

      if (reduced?.matches) {
        draw(back!, 1, false, 0, .35);
      } else {
        frame = requestAnimationFrame(render);
      }
    }

    restart();
    reduced?.addEventListener?.("change", restart);

    return () => {
      cancelAnimationFrame(frame);
      reduced?.removeEventListener?.("change", restart);
    };
  }, [ultimate, manga]);

  return (
    <>
      <canvas
        ref={backRef}
        width={W}
        height={H}
        aria-hidden="true"
        className="pack-aura-canvas pack-aura-back"
      />
      <canvas
        ref={frontRef}
        width={W}
        height={H}
        aria-hidden="true"
        className="pack-aura-canvas pack-aura-front"
      />
    </>
  );
}
