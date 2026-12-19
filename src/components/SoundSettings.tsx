import { useId, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { getSoundPreferences, getDefaultSoundPreferences, subscribeSoundPreferences, setSoundPreferences, unlockZenkaiAudio, playZenkaiSound } from "@/lib/sfx";

export function SoundSettings() {
  const prefs = useSyncExternalStore(subscribeSoundPreferences, getSoundPreferences, getDefaultSoundPreferences);
  const id = useId();
  return <details className="rounded-lg border border-border p-2 text-xs">
    <summary className="flex cursor-pointer items-center gap-2 font-semibold">
      {prefs.enabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} Paramètres audio
    </summary>
    <div className="mt-3 grid gap-3">
      <label className="flex items-center justify-between gap-2">Bruitages du jeu
        <input type="checkbox" checked={prefs.enabled} onChange={e => { setSoundPreferences({ enabled: e.target.checked }); unlockZenkaiAudio(); }} />
      </label>
      <label htmlFor={id}>Volume général : {prefs.volume} %</label>
      <input id={id} type="range" min={0} max={100} step={5} value={prefs.volume} onChange={e => setSoundPreferences({ volume: Number(e.target.value) })} className="w-full accent-amber-400" />
      {([ ["boosters", "Boosters et raretés"], ["ui", "Découvertes et récompenses"], ["notifications", "Sons des notifications"] ] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-2">{label}<input type="checkbox" checked={prefs[key]} onChange={e => setSoundPreferences({ [key]: e.target.checked })} /></label>)}
      <button type="button" disabled={!prefs.enabled || !prefs.volume || !prefs.boosters} className="min-h-9 rounded-md border border-border disabled:opacity-40" onClick={() => { unlockZenkaiAudio(); playZenkaiSound("rare"); }}>Tester le son</button>
    </div>
  </details>;
}
