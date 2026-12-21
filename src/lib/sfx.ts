/** Tiny synthesized sound effects (Web Audio, no files). */
let ctx: AudioContext | null = null;
function audio() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

/** Rising power-up hum lasting `seconds`. */
export function playCharge(seconds = 3, volume = 0.18) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + seconds * 0.9);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.1);
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(300, t);
  filter.frequency.exponentialRampToValueAtTime(5000, t + seconds);
  filter.connect(gain).connect(a.destination);
  for (const detune of [0, 7, -12]) {
    const o = a.createOscillator();
    o.type = "sawtooth";
    o.detune.value = detune * 100;
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(900, t + seconds);
    o.connect(filter);
    o.start(t);
    o.stop(t + seconds + 0.15);
  }
}

/** Energy explosion: noise burst + sub boom. */
export function playExplosion(volume = 1) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const len = a.sampleRate * 1.6;
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
  const noise = a.createBufferSource();
  noise.buffer = buf;
  const ng = a.createGain();
  ng.gain.value = 0.35 * volume;
  noise.connect(ng).connect(a.destination);
  noise.start(t);
  const boom = a.createOscillator();
  boom.type = "sine";
  boom.frequency.setValueAtTime(120, t);
  boom.frequency.exponentialRampToValueAtTime(30, t + 1.2);
  const bg = a.createGain();
  bg.gain.setValueAtTime(0.5 * volume, t);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  boom.connect(bg).connect(a.destination);
  boom.start(t);
  boom.stop(t + 1.5);
}

/** Sad descending fizzle for a failed awakening. */
export function playFizzle() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(320, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 1.2);
  const g = a.createGain();
  g.gain.setValueAtTime(0.2, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 1.4);
}


/** Original Zenkai sound effects. Preferences are local to the browser. */
export type ZenkaiSound = "pack" | "flip" | "common" | "uncommon" | "rare" | "epic" | "legend" | "myth" | "trans" | "duo" | "discover" | "coin" | "level" | "notify";
export type SoundPreferences = { enabled: boolean; volume: number; boosters: boolean; ui: boolean; notifications: boolean };
const soundKey = "zenkai:sound-preferences:v1";
const soundDefaults: SoundPreferences = { enabled: false, volume: 40, boosters: true, ui: true, notifications: true };
let preferences: SoundPreferences | undefined;
let master: GainNode | undefined;
let compressor: DynamicsCompressorNode | undefined;
let activeBus: GainNode | undefined;
let activePriority = 0;
let soundGeneration = 0;
let openingAudio = false;
let pendingLevel = false;
export function setOpeningAudio(active: boolean) {
  openingAudio = active;
  if (!active && pendingLevel) {
    pendingLevel = false;
    playZenkaiSound("level");
  }
}
export function resetOpeningAudio() {
  openingAudio = false;
  pendingLevel = false;
}
const listeners = new Set<() => void>();
export function getSoundPreferences(): SoundPreferences {
  if (typeof window === "undefined") return soundDefaults;
  if (preferences) return preferences;
  try {
    const stored = JSON.parse(window.localStorage.getItem(soundKey) ?? "null");
    const next = { ...soundDefaults };
    for (const key of ["enabled", "boosters", "ui", "notifications"] as const) {
      if (typeof stored?.[key] === "boolean") next[key] = stored[key];
    }
    if (typeof stored?.volume === "number" && Number.isFinite(stored.volume)) next.volume = Math.max(0, Math.min(100, stored.volume));
    return preferences = next;
  } catch { return preferences = { ...soundDefaults }; }
}
export function getDefaultSoundPreferences() { return soundDefaults; }
export function subscribeSoundPreferences(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function stopZenkaiSounds() {
  if (activeBus) { activeBus.disconnect(); activeBus = undefined; }
  activePriority = 0;
  soundGeneration++;
}
export function setSoundPreferences(patch: Partial<SoundPreferences>) {
  if (typeof window === "undefined") return;
  const previous = getSoundPreferences();
  const next = { ...previous, ...patch };
  next.volume = Number.isFinite(next.volume) ? Math.max(0, Math.min(100, next.volume)) : previous.volume;
  preferences = next;
  if (!next.enabled || !next.volume || !next.ui) pendingLevel = false;
  try { window.localStorage.setItem(soundKey, JSON.stringify(next)); } catch { /* session-only preferences */ }
  if (master) master.gain.value = next.enabled ? next.volume / 100 * .65 : 0;
  if (!next.enabled || !next.volume || previous.boosters !== next.boosters || previous.ui !== next.ui || previous.notifications !== next.notifications) stopZenkaiSounds();
  listeners.forEach(listener => listener());
}
export function getZenkaiAudioContext() {
  try { return audio(); } catch { return null; }
}
export function unlockZenkaiAudio() {
  if (!getSoundPreferences().enabled) return;
  try { audio(); } catch { /* unsupported audio */ }
}
export function playZenkaiSound(key: ZenkaiSound, discovery = false) {
  if (key === "level" && openingAudio) {
    const prefs = getSoundPreferences();
    if (prefs.enabled && prefs.volume && prefs.ui) pendingLevel = true;
    return;
  }
  const requestedAt = Date.now();
  const generation = soundGeneration;
  renderZenkaiSound(key, discovery, requestedAt, generation, true);
}
function renderZenkaiSound(key: ZenkaiSound, discovery: boolean, requestedAt: number, generation: number, retry: boolean) {
  const prefs = getSoundPreferences();
  const category = key === "notify" ? "notifications" : key === "coin" || key === "level" || key === "discover" ? "ui" : "boosters";
  if (!prefs.enabled || !prefs.volume || !prefs[category]) return;
  try {
    const a = audio();
    if (!a) return;
    if (a.state !== "running") {
      if (retry && a.state === "suspended") {
        void a.resume().then(() => {
          if (generation === soundGeneration && Date.now() - requestedAt < 500) {
            renderZenkaiSound(key, discovery, requestedAt, generation, false);
          }
        }).catch(() => {});
      }
      return;
    }
    if (!master) {
      master = a.createGain();
      compressor = a.createDynamicsCompressor();
      master.connect(compressor).connect(a.destination);
    }
    master.gain.value = prefs.volume / 100 * .65;
    const priority = category === "boosters" ? 3 : key === "level" ? 2 : 1;
    if (activeBus && activePriority > priority) return;
    stopZenkaiSounds();
    activePriority = priority;
    const bus = a.createGain();
    activeBus = bus;
    bus.connect(master);
    const start = a.currentTime;
    let endTime = start;
    function tone(f: number, d: number, t = 0, type: OscillatorType = "sine", amp = .2, end = f) {
      const o = a!.createOscillator(), g = a!.createGain(), s = start + t;
      o.type = type;
      o.frequency.setValueAtTime(f, s);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, end), s + d);
      g.gain.setValueAtTime(.0001, s);
      g.gain.exponentialRampToValueAtTime(amp, s + Math.min(.025, d / 4));
      g.gain.exponentialRampToValueAtTime(.0001, s + d);
      o.connect(g).connect(bus);
      o.onended = () => { o.disconnect(); g.disconnect(); };
      o.start(s); o.stop(s + d + .02);
      endTime = Math.max(endTime, s + d + .02);
    }
    function noise(d: number, t = 0, amp = .2, f = 1800, end = 300) {
      const b = a!.createBuffer(1, Math.ceil(a!.sampleRate * d), a!.sampleRate), samples = b.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const n = a!.createBufferSource(), g = a!.createGain(), filter = a!.createBiquadFilter(), s = start + t;
      n.buffer = b; filter.type = "bandpass";
      filter.frequency.setValueAtTime(f, s); filter.frequency.exponentialRampToValueAtTime(end, s + d);
      g.gain.setValueAtTime(amp, s); g.gain.exponentialRampToValueAtTime(.0001, s + d);
      n.connect(filter).connect(g).connect(bus);
      n.onended = () => { n.disconnect(); filter.disconnect(); g.disconnect(); };
      n.start(s); endTime = Math.max(endTime, s + d);
    }
    if (category === "boosters" && key !== "pack" && key !== "flip") noise(.18,0,.12,1800,6000);
    switch (key) {
      case "pack": noise(.12,0,.4,4000,1800); noise(.22,.1,.5,5000,700); tone(180,.25,.12,"sine",.25,65); break;
      case "flip": noise(.18,0,.3,1800,6000); break;
      case "common": tone(850,.09,0,"triangle",.2,420); break;
      case "uncommon": tone(660,.25); tone(990,.3,.07); break;
      case "rare": [880,1320,1760].forEach((f,i)=>tone(f,.45,i*.065,"sine",.16)); break;
      case "epic": tone(110,.6,0,"triangle",.3,440); [440,660,880].forEach((f,i)=>tone(f,.5,.15+i*.08,"sine",.15)); noise(.35,.15,.13,400,2800); break;
      case "legend": noise(.45,0,.16,400,5000); [261.63,392,523.25,659.25,783.99].forEach((f,i)=>tone(f,.85,i*.09,"triangle",.12)); tone(75,.7,.35,"sine",.3,42); break;
      case "myth": tone(65,.65,0,"sine",.45,30); noise(.6,0,.35,2200,120); [220,330,440,880].forEach((f,i)=>tone(f,.85,.18+i*.06,"triangle",.15)); break;
      case "trans": tone(65,.95,0,"sawtooth",.09,780); noise(.95,0,.2,300,6500); tone(55,1.1,.85,"sine",.5,24); noise(.9,.85,.35,6500,200); [440,554.37,659.25,880,1108.73,1318.5].forEach((f,i)=>tone(f,1.2,.9+i*.045,"sine",.12)); break;
      case "duo": tone(180,.65,0,"triangle",.24,650); tone(720,.65,.12,"triangle",.24,260); noise(.45,.65,.25,4000,400); tone(60,.7,.65,"sine",.4,28); [392,587.33,783.99,1174.66].forEach((f,i)=>tone(f,.8,.68+i*.035,"sine",.16)); break;
      case "discover": [523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,.45,i*.1,"triangle",.16)); break;
      case "coin": [1600,2300,3100].forEach((f,i)=>tone(f,.19,i*.06,"sine",.14,f*.92)); break;
      case "level": [392,523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,.55,i*.12,"triangle",.18)); break;
      case "notify": tone(880,.16,0,"sine",.13); tone(1174,.22,.11,"sine",.12); break;
    }
    if (discovery && prefs.ui) {
      const offset = endTime - start + .05;
      [523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,.45,offset+i*.1,"triangle",.16));
    }
    window.setTimeout(() => { if (activeBus === bus) stopZenkaiSounds(); }, Math.ceil((endTime - start) * 1000) + 100);
  } catch { stopZenkaiSounds(); }
}
const raritySounds = { commune: "common", non_commune: "uncommon", rare: "rare", epique: "epic", legendaire: "legend", mythique: "myth", transcendance: "trans", duo: "duo" } as const;
export function playCardRevealSound(rarity: keyof typeof raritySounds | "secrete", discovery = false) {
  if (rarity === "secrete") return;
  if (!getSoundPreferences().boosters) {
    if (discovery) playZenkaiSound("discover");
    return;
  }
  playZenkaiSound(raritySounds[rarity], discovery);
}
