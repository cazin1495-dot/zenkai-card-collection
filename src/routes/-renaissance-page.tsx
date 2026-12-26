import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Coins, Crown, Flame, Layers, Lock, Package, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { gameQuery } from "@/lib/game";

const RANKS = [
  { roman: "I", title: "L’Héritier", zen: 50000, bonus: 10, collection: [60,55,50,40,20,10], boosters: 2000, free: "0,10", zenkai: "0,20", reward: "Emblème et titre exclusifs" },
  { roman: "II", title: "L’Immortel", zen: 100000, bonus: 20, collection: [70,65,60,50,30,20], boosters: 3000, free: "0,20", zenkai: "0,40", reward: "Emblème, titre et aura de profil" },
  { roman: "III", title: "Le Souverain", zen: 150000, bonus: 30, collection: [80,75,70,60,40,30], boosters: 4000, free: "0,30", zenkai: "0,60", reward: "Emblème, titre, aura et bannière animée" },
  { roman: "IV", title: "L’Apothéose", zen: 250000, bonus: 40, collection: [90,85,80,75,50,40], boosters: 5000, free: "0,40", zenkai: "0,80", reward: "Emblème, titre, aura, bannière et dos de carte animé" },
  { roman: "V", title: "La Légende Éternelle", zen: 500000, bonus: 50, collection: [100,95,90,90,75,60], boosters: 7500, free: "0,50", zenkai: "1,00", reward: "Emblème, titre, aura, bannière, dos animé et profil ultime" },
] as const;
const RARITIES = ["Communes", "Peu communes", "Rares", "Épiques", "Légendaires", "Mythiques"] as const;
const fmt = (n: number) => n.toLocaleString("fr-FR");

export function RenaissancePage() {
  const { session } = useAuth();
  const game = useQuery({ ...gameQuery(session?.user.id ?? ""), enabled: !!session });
  const [selected, setSelected] = useState(0);
  const rank = RANKS[selected]!;
  const level = session && !game.isError ? game.data?.level ?? null : null;
  const levelReady = level !== null && level >= 350;
  const progress = level === null ? 0 : Math.min(100, Math.max(0, level / 350 * 100));

  return (
    <div className="relative mx-auto max-w-6xl space-y-5 px-3 py-6 sm:px-6 sm:py-10">
      <section className="relative isolate overflow-hidden rounded-3xl border border-violet-500/35 bg-[#100c19] px-4 py-8 text-center shadow-[0_0_45px_#7c3aed18] sm:py-12">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,#6d28d94d,transparent_65%)]" />
        <p className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-950/60 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-violet-200"><Sparkles className="size-3" /> Aperçu local · non activé</p>
        <div aria-hidden className="relative mx-auto mt-5 grid size-24 place-items-center rounded-full border border-violet-400/50 bg-violet-950/70 shadow-[0_0_45px_#a855f74d]"><div className="absolute inset-2 rotate-45 rounded-2xl border border-violet-400/40" /><Flame className="size-12 text-violet-200 drop-shadow-[0_0_12px_#a855f7]" /></div>
        <h1 className="mt-5 font-display text-2xl font-black uppercase tracking-wide text-violet-100 sm:text-4xl">Renaissance Zenkai</h1>
        <p className="mt-3 text-sm text-violet-200/80 sm:text-base">La fin d’une collection. Le début d’une légende.</p>
        <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">Atteins le niveau 350, reconstruis ta collection à chaque cycle et débloque cinq rangs de prestige.</p>
        <p className="mt-5 text-xs font-semibold text-violet-300">Rang personnel : système non activé</p>
      </section>

      <section aria-labelledby="renaissance-rangs" className="rounded-2xl border border-violet-400/20 bg-card/60 p-4 sm:p-5">
        <h2 id="renaissance-rangs" className="text-base font-bold text-violet-100">Les cinq Ascensions</h2>
        <p className="mt-1 text-xs text-muted-foreground">Sélectionne un rang pour consulter ses futures conditions et récompenses.</p>
        <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-3">
          {RANKS.map((item, index) => (
            <button key={item.roman} type="button" aria-pressed={selected === index} aria-label={`Ascension ${item.roman} — ${item.title}`} onClick={() => setSelected(index)} className={`min-w-0 rounded-xl border px-1 py-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 sm:px-3 sm:py-5 ${selected === index ? "border-violet-400 bg-violet-950/70 text-violet-100 shadow-[0_0_18px_#a855f726]" : "border-border bg-background/50 text-muted-foreground hover:border-violet-500/50"}`}>
              <Crown aria-hidden className="mx-auto size-5 sm:size-7" />
              <span className="mt-2 block font-display text-lg font-black sm:text-2xl">{item.roman}</span>
              <span className="mt-1 hidden text-[11px] leading-tight sm:block">{item.title}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 text-center"><p className="text-xs font-bold uppercase tracking-widest text-violet-400">Ascension {rank.roman}</p><p className="mt-1 text-xl font-bold text-violet-100">{rank.title}</p></div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="renaissance-conditions" className="rounded-2xl border border-violet-400/20 bg-card/60 p-4 sm:p-5">
          <h2 id="renaissance-conditions" className="font-bold text-violet-100">Conditions de Renaissance · {rank.roman}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Niveau réel du compte. Autres seuils proposés, non évalués à ce stade.</p>
          <div className="mt-5 rounded-xl border border-violet-400/20 bg-violet-950/25 p-3">
            <div className="flex items-center justify-between gap-2 text-sm"><span className="font-semibold">Niveau maximum</span><span className={levelReady ? "font-bold text-emerald-300" : "font-bold text-violet-200"}>{level === null ? (game.isError ? "Indisponible" : "Non chargé") : `${level} / 350`}</span></div>
            {level !== null && <div role="progressbar" aria-label="Niveau vers la Renaissance" aria-valuemin={0} aria-valuemax={350} aria-valuenow={Math.min(350, level)} className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${levelReady ? "bg-emerald-400" : "bg-gradient-to-r from-violet-600 to-fuchsia-400"}`} style={{ width: `${progress}%` }} /></div>}
            {levelReady && <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300"><CheckCircle2 className="size-4" /> Condition de niveau atteinte</p>}
          </div>
          <dl className="mt-4 divide-y divide-white/5">
            {RARITIES.map((rarity, index) => <div key={rarity} className="flex items-center justify-between gap-2 py-2.5 text-sm"><dt>{rarity}</dt><dd className="text-right"><span className="font-semibold text-violet-200">{rank.collection[index]} %</span><span className="ml-2 text-[10px] text-muted-foreground">Non évalué</span></dd></div>)}
            <div className="flex items-center justify-between gap-2 py-2.5 text-sm"><dt>Boosters du cycle</dt><dd className="text-right"><span className="font-semibold text-violet-200">{fmt(rank.boosters)}</span><span className="ml-2 text-[10px] text-muted-foreground">Non évalué</span></dd></div>
            <div className="flex items-center justify-between gap-2 py-2.5 text-sm"><dt>Ventes et échanges en cours</dt><dd className="text-right"><span className="font-semibold text-violet-200">Aucun</span><span className="ml-2 text-[10px] text-muted-foreground">Non évalué</span></dd></div>
          </dl>
        </section>
        <section aria-labelledby="renaissance-recompenses" className="rounded-2xl border border-violet-400/20 bg-card/60 p-4 sm:p-5">
          <h2 id="renaissance-recompenses" className="font-bold text-violet-100">Récompenses prévues · {rank.roman}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Montants provisoires, aucune distribution dans cet aperçu.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-amber-400/20 bg-amber-950/15 p-3 text-center"><Coins className="mx-auto size-7 text-amber-300" /><p className="mt-2 text-lg font-black text-amber-200">{fmt(rank.zen)}</p><p className="text-xs text-muted-foreground">Zen</p></div>
            <div className="rounded-xl border border-violet-400/20 bg-violet-950/20 p-3 text-center"><Package className="mx-auto size-7 text-violet-300" /><p className="mt-2 text-lg font-black text-violet-100">{rank.bonus}</p><p className="text-xs text-muted-foreground">Boosters bonus</p></div>
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-violet-400/20 p-3"><Crown className="size-6 shrink-0 text-violet-300" /><p className="text-sm font-semibold">{rank.reward}</p></div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0 text-violet-300" /> Aucune carte Manga garantie. Les récompenses ne réservent aucun exemplaire.</p>
        </section>
      </div>

      <section className="relative isolate overflow-hidden rounded-2xl border border-violet-500/40 bg-[#151022] p-4 sm:p-6">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_right,#7c3aed30,transparent_70%)]" />
        <div className="flex items-center gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-xl border border-violet-400/40 bg-violet-950/50"><Layers className="size-6 text-violet-200" /></div><div><h2 className="font-display text-lg font-black text-violet-100 sm:text-xl">Ascension Manga</h2><p className="text-xs text-violet-300">Volume I · 20 illustrations sélectionnées</p></div></div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Éditions limitées mondialement, numéros de série uniques et aucun doublon personnel. Obtention naturelle dans les boosters compatibles après la première Renaissance.</p>
        <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-violet-400/20 bg-black/20 p-3"><p className="text-xs text-muted-foreground">Packs gratuits · rang {rank.roman}</p><p className="mt-1 text-2xl font-black text-violet-200">{rank.free} %</p></div><div className="rounded-xl border border-violet-400/20 bg-black/20 p-3"><p className="text-xs text-muted-foreground">Pack Zenkai · rang {rank.roman}</p><p className="mt-1 text-2xl font-black text-violet-200">{rank.zenkai} %</p></div></div>
        <p className="mt-3 text-xs text-muted-foreground">Taux globaux prévus par booster éligible. Aucun tirage Manga au rang 0. Pas de garantie ni de pity Manga.</p>
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-violet-400/20 bg-background/40 p-3 text-sm text-violet-200"><Lock className="size-4 shrink-0" /> Catalogue Manga en préparation</div>
      </section>

      <section className="rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-bold text-amber-200"><ShieldCheck className="size-5" /> Le sacrifice de la Renaissance</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Lors d’une future Renaissance, les cartes non protégées seront recyclées contre des Zen et le joueur repartira au niveau 1. Les Secrètes, les Ascensions Manga et les cartes événementielles protégées seront conservées. Les montants et protections exacts seront validés côté serveur.</p>
        <button type="button" disabled className="mt-5 flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-violet-400/20 bg-violet-950/40 px-4 py-3 text-sm font-bold text-violet-200/60"><Lock className="size-4" /> Accomplir ma Renaissance</button>
        <p className="mt-2 text-center text-xs text-muted-foreground">Indisponible — aucune carte ni progression ne peut être modifiée depuis cet aperçu.</p>
      </section>
    </div>
  );
}
