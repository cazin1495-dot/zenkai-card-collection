import { getSoundPreferences, getZenkaiAudioContext, subscribeSoundPreferences } from "@/lib/sfx";

// A streaming media element avoids decoding the Awakening track into RAM.
// This channel is intentionally independent of stopZenkaiSounds().
export const MANGA_AWAKENING_THEME = "/manga-awakening/theme.m4a";
export function createMangaAwakeningMusic(onBlocked: (blocked: boolean) => void) {
  let media: HTMLAudioElement | null = null;
  let ctx: AudioContext | null = null;
  let source: MediaElementAudioSourceNode | null = null;
  let gain: GainNode | null = null;
  let wanted = false, secret = false, disposed = false, playing = false, started = false;
  let epoch = 0;
  let pageAway = false;
  let pauseTimer: number | undefined;
  const volume = () => {
    const p = getSoundPreferences();
    return p.enabled && p.boosters ? p.volume / 100 * .7 : 0;
  };
  const clearPause = () => { if (pauseTimer !== undefined) window.clearTimeout(pauseTimer); pauseTimer = undefined; };
  const ramp = (target: number, seconds: number) => {
    if (!gain || !ctx) return;
    const now = ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(target, now + seconds);
    } catch { /* audio must never interrupt the opening */ }
  };
  function pause(fade = 0, reset = false) {
    epoch++; playing = false; started = false; clearPause();
    ramp(0, fade);
    const stop = () => {
      pauseTimer = undefined;
      if (!media) return;
      try { media.pause(); } catch { /* media unavailable */ }
      if (reset) { try { media.currentTime = 0; } catch { /* not loaded */ } }
    };
    if (fade && media && !media.paused && ctx?.state === "running") pauseTimer = window.setTimeout(stop, fade * 1000);
    else stop();
  }
  function prepare() {
    if (disposed || !volume() || media) return;
    const audioContext = getZenkaiAudioContext();
    if (!audioContext) return;
    let next: HTMLAudioElement | null = null;
    try {
      next = new Audio(MANGA_AWAKENING_THEME);
      next.preload = "auto";
      next.loop = true;
      const nextGain = audioContext.createGain();
      nextGain.gain.value = 0;
      const nextSource = audioContext.createMediaElementSource(next);
      nextSource.connect(nextGain).connect(audioContext.destination);
      ctx = audioContext; media = next; source = nextSource; gain = nextGain;
    } catch { next?.removeAttribute("src"); }
  }
  function sync() {
    if (disposed) return;
    const target = volume();
    if (!wanted || secret || !target || document.hidden || pageAway) {
      pause(secret && target && !document.hidden && !pageAway ? .12 : 0);
      onBlocked(false);
      return;
    }
    prepare();
    if (!ctx || !media) { onBlocked(true); return; }
    clearPause();
    if (playing && (!started || !media.paused)) { if (started) ramp(target, .15); return; }
    const attempt = ++epoch;
    playing = true;
    ramp(0, 0);
    const audioContext = ctx;
    const element = media;
    // Both calls occur synchronously when retry() is invoked from a gesture.
    try {
      const resume = audioContext.state === "running" ? Promise.resolve() : audioContext.resume();
      const play = element.play();
      Promise.all([resume, play]).then(() => {
        if (disposed || attempt !== epoch) return;
        if (audioContext.state !== "running") throw new Error("Audio suspended");
        started = true; ramp(volume(), .65); onBlocked(false);
      }).catch(() => {
        if (disposed || attempt !== epoch) return;
        pause(); onBlocked(true);
      });
    } catch { pause(); onBlocked(true); }
  }
  const unsubscribe = subscribeSoundPreferences(sync);
  const visibility = () => sync();
  const pagehide = () => { pageAway = true; pause(); };
  const pageshow = () => { pageAway = false; sync(); };
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", pagehide);
  window.addEventListener("pageshow", pageshow);
  return {
    prepare,
    begin() { if (disposed || wanted) return; wanted = true; sync(); },
    retry() {
      if (disposed || !wanted || secret || !volume() || document.hidden || pageAway) return;
      if (ctx && ctx.state !== "running") {
        // A resume requested before user activation may still be pending.
        try { void ctx.resume().catch(() => { if (!disposed && wanted && !secret) onBlocked(true); }); } catch { onBlocked(true); }
      }
      if (!playing || (started && media?.paused)) sync();
    },
    setSecret(active: boolean) { if (disposed) return; secret = active; sync(); },
    end() { if (disposed) return; wanted = false; secret = false; pause(0, true); },
    dispose(fade = 0) {
      if (disposed) return;
      disposed = true; wanted = false;
      const fading = fade > 0 && !!media && !media.paused && ctx?.state === "running" && !document.hidden;
      pause(fading ? fade : 0, true);
      unsubscribe(); document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pagehide);
      window.removeEventListener("pageshow", pageshow);
      const release = () => {
        try { source?.disconnect(); } catch { /* already disconnected */ }
        try { gain?.disconnect(); } catch { /* already disconnected */ }
        try { if (media) { media.removeAttribute("src"); media.load(); } } catch { /* media unavailable */ }
        media = null; ctx = null; source = null; gain = null;
      };
      if (fading) window.setTimeout(release, fade * 1000 + 1);
      else release();
    },
  };
}
