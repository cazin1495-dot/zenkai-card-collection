import { playZenkaiSound } from "@/lib/sfx";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Coins, Gift, Lock, Snowflake, Star, X, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ADVENT_PACK_LABELS, adventAvailableCount, adventClosed, claimAdvent, type AdventReceipt, type AdventState } from "@/lib/advent.beta2";

const format = (n: number) => n.toLocaleString("fr-FR");
const parisTime = (time: string) => new Date(time).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
const periods = ["Flocon hivernal", "Magie hivernale", "Esprit de Noël", "Miracle de Noël", "Apogée de Noël"];

export function AdventCalendar({ userId, state, failed, retry }: {
  userId: string; state: AdventState | undefined; failed: boolean; retry: () => void;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<number | null>(null);
  const [receipt, setReceipt] = useState<AdventReceipt | null>(null);
  const [newGift, setNewGift] = useState(false);
  const lock = useRef(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const boundary = state?.next_unlock_at ?? (state?.active ? state.closes_at : null);
    if (!state || !boundary) { setRemaining(null); return; }
    const duration = Math.max(0, Date.parse(boundary) - Date.parse(state.server_time));
    const start = performance.now();
    const tick = () => setRemaining(Math.max(0, Math.ceil((duration - (performance.now() - start)) / 1000)));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [state]);

  const claimed = new Map<number, AdventReceipt>(state?.claims.map(item => [item.day, item] as const) ?? []);
  const active = !!state?.active && !failed;
  const stage = active && state ? Math.ceil(state.available_through / 5) : 0;
  async function open(day: number) {
    const previous = claimed.get(day);
    if (previous) { setNewGift(false); setReceipt(previous); return; }
    if (!active || !state || day > state.available_through || lock.current) return;
    lock.current = true; setBusy(day);
    try {
      const result = await claimAdvent(day);
      setNewGift(!result.already_claimed);
        if (!result.already_claimed) playZenkaiSound("coin");
      setReceipt(result);
      qc.setQueryData<AdventState>(["beta2-advent-2026", userId], current => current ? {
        ...current,
        claims: [...current.claims.filter(c => c.day !== day), result].sort((a,b) => a.day - b.day),
        cosmetics: [...current.cosmetics.filter(c => !result.reward.cosmetics.some(r => r.category === c.category && r.id === c.id)), ...result.reward.cosmetics],
      } : current);
    } catch {
      toast.error("Cadeau non confirmé. Actualise le calendrier puis réessaie sans risque de double attribution.");
    } finally {
      try {
        await Promise.all(["beta2-advent-2026", "game", "profile", "beta2-event-shop", "beta2-booster-shop", "beta2-recycle-quote"].map(key => qc.invalidateQueries({queryKey: [key, userId]})));
      } finally { lock.current = false; setBusy(null); }
    }
  }
  return <section aria-label="Calendrier de l'Avent" className="relative mt-6 overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-emerald-950 via-slate-950 to-red-950 p-3 text-white sm:p-8">
    {Array.from({ length: 28 }, (_, i) => <Snowflake key={i} aria-hidden="true" className="pointer-events-none absolute size-4 text-sky-100/20 motion-safe:animate-pulse" style={{left:`${i*37%100}%`,top:`${i*23%100}%`,animationDelay:`${i*0.17}s`}}/>)}
    <div className="relative">
      <header className="mb-6 text-center">
        <Gift className="mx-auto size-11 text-amber-300" aria-hidden="true"/>
        <p className="mt-3 text-xs font-bold tracking-widest text-amber-300">ÉDITION LIMITÉE • BÊTA 2</p>
        <h2 className="mt-2 font-display text-2xl font-black text-amber-100 sm:text-4xl">Noël Zenkai 2026</h2>
        <p className="mt-2 text-sm text-emerald-100/80">25 cases, des surprises et des cadeaux exclusifs.</p>
      </header>
      {failed ? <div className="mb-4 text-center"><p role="alert">Calendrier indisponible.</p><Button variant="outline" onClick={retry}>Réessayer</Button></div> : !state ? <p role="status" className="mb-4 text-center">Chargement du calendrier…</p> : !state.active ? <p role="status" className="mb-4 text-center text-amber-200">{adventClosed(state) ? "Événement terminé" : "Le calendrier ouvrira prochainement."}</p> : null}
      <div className="mb-4 rounded-xl border border-emerald-400/30 bg-black/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Timer className="size-5 text-emerald-300"/><div><p className="font-bold">{stage ? periods[stage-1] : "Recharge des boosters"}</p><p className="text-xs text-emerald-100/80">{stage ? `Du ${stage*5-4} au ${stage*5} décembre` : "Bonus en attente"}</p></div></div><div className="text-right"><p className="text-xl font-black text-emerald-300">{10-stage} min</p><p className="text-xs">{stage ? `−${stage*10} %` : "Délai normal"}</p></div></div>
        <div className="mt-3 grid grid-cols-5 gap-1" aria-label="Paliers de recharge">
          {periods.map((name,i) => <div key={name} className={`rounded border p-1 text-center text-[10px] sm:text-xs ${stage===i+1 ? "border-emerald-300 bg-emerald-900" : "border-white/10 bg-white/5"}`}><p>{i*5+1}–{i*5+5}</p><p className="font-bold">−{(i+1)*10}%</p></div>)}
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"><span>{claimed.size}/25 cadeaux récupérés</span>{state && active && <span className="font-bold text-emerald-300">{adventAvailableCount(state)} à ouvrir</span>}</div>
      <div role="progressbar" aria-label="Cadeaux récupérés" aria-valuemin={0} aria-valuemax={25} aria-valuenow={claimed.size} className="mb-4 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-amber-300" style={{width:`${claimed.size/25*100}%`}}/></div>
      <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
        {Array.from({length:25},(_,i) => i+1).map(day => {
          const done = claimed.has(day); const available = active && day <= (state?.available_through ?? 0); const milestone = day%5===0;
          return <button key={day} type="button" aria-label={done ? `Voir le cadeau du ${day} décembre` : available ? `Ouvrir la case du ${day} décembre` : `Case du ${day} décembre verrouillée`} disabled={(!done && !available) || busy !== null} onClick={() => void open(day)} className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center transition motion-safe:hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 sm:min-h-28 ${done ? "border-emerald-300/50 bg-emerald-950/80" : milestone ? "border-amber-300/70 bg-gradient-to-br from-amber-800/80 to-red-950" : available ? "border-emerald-300/60 bg-gradient-to-br from-emerald-700 to-emerald-950" : "border-white/15 bg-slate-900/80"} disabled:cursor-default ${!available && !done ? "opacity-65" : ""}`}>
            <span className={`text-base font-black sm:text-2xl ${milestone ? "text-amber-200" : "text-white"}`}>{day}</span>
            {done ? <Check className="size-5 text-emerald-300 sm:size-7"/> : available ? <Gift className="size-5 text-amber-200 sm:size-7"/> : <Lock className="size-4 text-white/60 sm:size-6"/>}
            {milestone && <Star aria-hidden="true" className="absolute right-1 top-1 size-2.5 fill-amber-300 text-amber-300 sm:size-3"/>}
            <span className="text-[9px] leading-tight sm:text-xs">{busy===day ? "Ouverture…" : done ? "Reçu" : available ? "Ouvrir" : "Fermé"}</span>
          </button>;
        })}
      </div>
      <p className="mt-5 text-center text-xs text-amber-100/80">Une nouvelle case à minuit (heure de Paris). Les cases oubliées restent récupérables jusqu'au 25 décembre inclus.</p>
      {state?.active && state.next_unlock_at && <p className="mt-2 text-center text-sm text-amber-200">Prochaine case : {parisTime(state.next_unlock_at)} {remaining!==null && `· ${Math.floor(remaining/3600)} h ${Math.floor(remaining/60)%60} min ${remaining%60} s`}</p>}
    </div>
    <Dialog.Root open={receipt!==null} onOpenChange={open => {if(!open)setReceipt(null);}}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[1200] bg-black/75"/><Dialog.Content className="fixed left-1/2 top-1/2 z-[1201] max-h-[85dvh] w-[calc(100%_-_24px)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-amber-300/50 bg-gradient-to-b from-emerald-950 to-slate-950 p-6 text-center text-white shadow-2xl">
        <Dialog.Close asChild><button type="button" aria-label="Fermer" className="absolute right-3 top-3 rounded p-2"><X className="size-5"/></button></Dialog.Close>
        <Gift className="mx-auto size-14 text-amber-300 motion-safe:animate-bounce"/>
        <Dialog.Title className="mt-3 text-2xl font-black text-amber-200">{receipt?.day} décembre</Dialog.Title>
        <Dialog.Description className="mt-1 text-sm text-emerald-100">{newGift ? "Joyeux Noël ! Tes cadeaux sont ajoutés à ton compte." : "Tes cadeaux déjà récupérés."}</Dialog.Description>
        {receipt && <div className="my-5 space-y-2 text-left">
          {receipt.reward.zen>0 && <p className="flex items-center gap-2 rounded-lg bg-white/10 p-3 font-bold"><Coins className="size-5 text-amber-300"/> {format(receipt.reward.zen)} Zen</p>}
          {receipt.reward.bonus_boosters>0 && <p className="rounded-lg bg-white/10 p-3 font-bold">+{receipt.reward.bonus_boosters} boosters bonus</p>}
          {Object.entries(receipt.reward.reward_packs).map(([id,count]) => <p key={id} className="rounded-lg bg-white/10 p-3 font-bold">×{count} {ADVENT_PACK_LABELS[id]}</p>)}
          {receipt.reward.cosmetics.map(c => <p key={`${c.category}:${c.id}`} className="rounded-lg border border-amber-300/30 bg-amber-950/50 p-3 font-bold text-amber-200">{c.category === "title" ? "Titre" : c.category === "frame" ? "Cadre" : "Bannière"} : {c.label}</p>)}
        </div>}
        <Dialog.Close asChild><Button className="w-full bg-amber-300 font-bold text-slate-950 hover:bg-amber-200">Continuer</Button></Dialog.Close>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </section>;
}
