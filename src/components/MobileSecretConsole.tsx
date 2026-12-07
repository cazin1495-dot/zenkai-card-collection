import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { KONAMI, WORD } from "@/lib/browser-secret-sequences";

export type MobileSecretUnlock = (id: "word" | "konami", sequence: string[]) => void;
const HOLD_MS = 2000;
const MOVE_LIMIT = 12;
const logoFor = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>("[data-secret-logo]") : null;

export function MobileSecretConsole({ enabled, onUnlock }: {
  enabled: boolean;
  onUnlock: MobileSecretUnlock;
}) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [invalid, setInvalid] = useState(false);
  const keys = useRef<string[]>([]);
  const logo = useRef<HTMLElement | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  function close() {
    keys.current = [];
    setWord("");
    setInvalid(false);
    setOpen(false);
  }

  useEffect(() => {
    if (!enabled) {
      close();
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let press: { id: number; x: number; y: number; logo: HTMLElement } | null = null;
    let suppressLogoClick = false;
    function cancel() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      press = null;
    }
    function down(event: PointerEvent) {
      cancel();
      if (event.isPrimary === false) return;
      // A new physical press must never inherit an old click suppression.
      suppressLogoClick = false;
      if (event.pointerType !== "touch") return;
      const target = logoFor(event.target);
      if (!target) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, logo: target };
      timer = setTimeout(() => {
        if (!press || !press.logo.isConnected || document.hidden) { cancel(); return; }
        logo.current = press.logo;
        suppressLogoClick = true;
        cancel();
        keys.current = [];
        setWord("");
        setInvalid(false);
        setOpen(true);
      }, HOLD_MS);
    }
    function move(event: PointerEvent) {
      if (press && event.pointerId === press.id &&
          Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVE_LIMIT) cancel();
    }
    function click(event: MouseEvent) {
      // Capture before the router and before the normal ten-click listener.
      if (suppressLogoClick && logoFor(event.target)) {
        suppressLogoClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    function menu(event: MouseEvent) {
      if ((press || suppressLogoClick) && logoFor(event.target)) event.preventDefault();
    }
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", cancel, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("scroll", cancel, true);
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    window.addEventListener("click", click, true);
    window.addEventListener("contextmenu", menu, true);
    return () => {
      cancel();
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", cancel, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("scroll", cancel, true);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
      window.removeEventListener("click", click, true);
      window.removeEventListener("contextmenu", menu, true);
    };
  }, [enabled]);

  function enterKey(key: string) {
    keys.current = [...keys.current, key].slice(-KONAMI.length);
    if (keys.current.join(",") !== KONAMI.join(",")) return;
    const sequence = [...keys.current];
    close();
    onUnlock("konami", sequence);
  }

  return (
    <Dialog.Root open={enabled && open} onOpenChange={value => { if (!value) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[1200] bg-black/85" />
        <Dialog.Content data-secret-console className="fixed left-1/2 top-1/2 z-[1201] max-h-[85dvh] w-[calc(100%-24px)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-violet-500/60 bg-slate-950 p-4 text-white shadow-2xl"
          onOpenAutoFocus={event => { event.preventDefault(); title.current?.focus(); }}
          onCloseAutoFocus={event => { event.preventDefault(); if (logo.current?.isConnected) logo.current.focus({ preventScroll: true }); }}>
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title ref={title} tabIndex={-1} className="font-display text-lg font-bold">Terminal Zenkai</Dialog.Title>
            <Dialog.Close asChild><button type="button" className="min-h-11 rounded-lg border border-slate-600 px-3 text-sm">Fermer</button></Dialog.Close>
          </div>
          <Dialog.Description className="mt-1 text-xs text-slate-400">Interface secrète</Dialog.Description>
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={event => {
            event.preventDefault();
            const sequence = [...word.toLowerCase()];
            if (sequence.join(",") !== WORD.join(",")) { setInvalid(true); return; }
            close();
            onUnlock("word", sequence);
          }}>
            <input aria-label="Commande secrète" className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 text-base" value={word}
              onChange={event => { setWord(event.target.value); setInvalid(false); }} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32} />
            <button type="submit" className="min-h-11 rounded-lg bg-violet-700 px-3 font-bold">Valider</button>
          </form>
          {invalid && <p className="mt-2 text-sm text-slate-400" role="status">Aucune réponse.</p>}
          <div aria-label="Manette secrète" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
            <div className="grid grid-cols-3 gap-1">
              {[
                { key: "arrowup", label: "Haut", glyph: "↑", pos: "col-start-2 row-start-1" },
                { key: "arrowleft", label: "Gauche", glyph: "←", pos: "col-start-1 row-start-2" },
                { key: "arrowright", label: "Droite", glyph: "→", pos: "col-start-3 row-start-2" },
                { key: "arrowdown", label: "Bas", glyph: "↓", pos: "col-start-2 row-start-3" },
              ].map(item => <button key={item.key} type="button" aria-label={item.label} onClick={() => enterKey(item.key)} className={`${item.pos} size-12 touch-manipulation rounded-lg bg-slate-700 text-xl active:bg-violet-600`}>{item.glyph}</button>)}
            </div>
            <div className="flex gap-2">
              {["b", "a"].map(key => <button key={key} type="button" onClick={() => enterKey(key)} className="size-12 touch-manipulation rounded-full bg-violet-700 font-bold active:bg-violet-500">{key.toUpperCase()}</button>)}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
