import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createMangaAwakeningMusic } from "@/lib/manga-awakening-music";

export const MANGA_AWAKENING_VIDEO = "/manga-awakening/reveal.mp4";
export const MANGA_AWAKENING_VIDEO_TIMEOUT = 20000;

/** A single music owner per validated receipt, mounted above all reveal stages. */
export function MangaAwakeningTheme({ recap = false }: { recap?: boolean }) {
  const controller = useRef<ReturnType<typeof createMangaAwakeningMusic> | null>(null);
  const [blocked, setBlocked] = useState(false);
  const inRecap = useRef(recap);
  inRecap.current = recap;
  useEffect(() => {
    const music = createMangaAwakeningMusic(setBlocked);
    controller.current = music;
    const retry = () => music.retry();
    window.addEventListener("pointerdown", retry, true);
    window.addEventListener("keydown", retry, true);
    music.begin();
    return () => {
      window.removeEventListener("pointerdown", retry, true);
      window.removeEventListener("keydown", retry, true);
      music.dispose(inRecap.current ? .3 : 0);
      controller.current = null;
    };
  }, []);
  return blocked ? <button type="button" className="relative z-[1001] rounded-full border border-purple-400 px-4 py-2 text-sm" onClick={() => controller.current?.retry()}>Relancer la musique Manga Awakening</button> : null;
}

/** No card generation or acknowledgement here. Failure must not hide a receipt. */
export function MangaAwakeningCinema({ onDone }: { onDone: () => void }) {
  const done = useRef(false);
  const callback = useRef(onDone);
  callback.current = onDone;
  const [fallback, setFallback] = useState(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    callback.current();
  }, []);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => { if (motion.matches) setFallback(true); };
    change();
    motion.addEventListener("change", change);
    const timer = window.setTimeout(finish, MANGA_AWAKENING_VIDEO_TIMEOUT);
    return () => { window.clearTimeout(timer); motion.removeEventListener("change", change); };
  }, [finish]);
  useEffect(() => {
    if (!fallback) return;
    const timer = window.setTimeout(finish, 1200);
    return () => window.clearTimeout(timer);
  }, [fallback, finish]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <section className="fixed inset-0 z-[1000] flex items-center justify-center overflow-hidden bg-[#090711]" aria-label="Cinématique Manga Awakening">
      {fallback ? <h2 className="px-4 text-center text-3xl font-black italic tracking-wide text-white sm:text-5xl">MANGA AWAKENING</h2> :
        <video aria-label="Transformation du booster Zenkai en planche manga" src={MANGA_AWAKENING_VIDEO} autoPlay muted playsInline preload="auto" disablePictureInPicture
          className="h-full w-full object-contain" onEnded={finish} onError={() => setFallback(true)} />}
    </section>, document.body,
  );
}
