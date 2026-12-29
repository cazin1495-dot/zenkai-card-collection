import { useEffect, useRef } from "react";
import { mountMangaRevealAura } from "./manga-reveal-aura-engine.js";

/** Purely decorative printed ink, behind the existing card button. */
export function MangaRevealAura() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof CanvasRenderingContext2D === "undefined") return undefined;
    try {
      return mountMangaRevealAura(canvas);
    } catch {
      canvas.style.visibility = "hidden";
      return undefined;
    }
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="manga-reveal-aura-v3" />;
}
