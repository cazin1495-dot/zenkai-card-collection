import { getSoundPreferences, subscribeSoundPreferences } from "@/lib/sfx";

// Own media channel: independent of the card reveal sound bus.
// The element survives the transition from the dragon to the cards.
export function createSealMusic(audio: HTMLAudioElement, onBlocked: (blocked: boolean) => void) {
  let cue = 21.8, wanted = false, secret = false, disposed = false;
  let pageAway = false, pending = false, initialSeek = false, epoch = 0;
  const volume = () => {
    const p = getSoundPreferences();
    return p.enabled && p.boosters ? Math.max(0, Math.min(1, p.volume / 100)) : 0;
  };
  const allowed = () => wanted && !secret && !disposed && !document.hidden && !pageAway && volume() > 0;
  function seek() {
    // V8 asset starts at the cue: do not wait for metadata before play().
    if (cue === 0) {
      try { if (audio.currentTime !== 0) audio.currentTime = 0; return true; }
      catch { return false; }
    }
    if (audio.readyState < 1 || !Number.isFinite(audio.duration)) return false;
    try { audio.currentTime = Math.max(0, Math.min(cue, Math.max(0, audio.duration - 1))); return true; }
    catch { return false; }
  }
  function silence() {
    ++epoch; pending = false;
    // Mute AND pause synchronously, including on mobile where volume can be read-only.
    audio.muted = true;
    try { audio.pause(); } catch { /* never interrupt a reveal */ }
  }
  function sync() {
    if (!allowed()) { silence(); if (!disposed) onBlocked(false); return; }
    if (pending) return;
    try {
      if (!initialSeek) {
        if (!seek()) { onBlocked(true); return; }
        initialSeek = true;
      }
      audio.volume = volume();
      if (!audio.paused && !audio.ended) { audio.muted = false; onBlocked(false); return; }
      if (audio.ended && !seek()) { onBlocked(true); return; }
      const attempt = ++epoch;
      pending = true;
      audio.muted = false;
      void audio.play().then(() => {
        if (attempt !== epoch) return;
        pending = false;
        if (!allowed()) { silence(); return; }
        onBlocked(false);
      }, () => {
        if (attempt !== epoch) return;
        silence(); if (!disposed) onBlocked(true);
      });
    } catch { silence(); if (!disposed) onBlocked(true); }
  }
  const loaded = () => { if (!wanted) seek(); else sync(); };
  const ended = () => { if (allowed()) { initialSeek = false; sync(); } };
  const hide = () => { pageAway = true; silence(); };
  const show = () => { pageAway = false; sync(); };
  const unsubscribe = subscribeSoundPreferences(sync);
  audio.addEventListener("loadedmetadata", loaded);
  audio.addEventListener("ended", ended);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);
  audio.muted = true;
  return {
    setCue(value: number) { if (!wanted && Number.isFinite(value)) { cue = value; seek(); } },
    begin(value: number) { if (disposed || wanted) return; cue = value; wanted = true; initialSeek = false; sync(); },
    retry() { if (allowed()) sync(); },
    setSecret(active: boolean) { if (disposed) return; secret = active; sync(); },
    dispose() {
      if (disposed) return;
      disposed = true; wanted = false; silence();
      unsubscribe(); audio.removeEventListener("loadedmetadata", loaded); audio.removeEventListener("ended", ended);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", hide); window.removeEventListener("pageshow", show);
    },
  };
}
