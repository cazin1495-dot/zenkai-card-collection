import { mangaApotheoseEnabled, mangaEterniteEnabled } from "@/lib/manga-chapters-gate";
import { MangaEternitePreview } from "@/components/MangaEternitePreview";
import { MangaApotheosePreview } from "@/components/MangaApotheosePreview";
import { MangaCollectionPanel } from "@/components/MangaCards";
import { useState, useRef } from "react";
import { RenaissanceCinematic, type RenaissanceReceipt } from "@/components/RenaissanceCinematic";
import { renaissanceQuoteV5Query, executeRenaissanceV5 } from "@/lib/renaissance-quote-v5.beta2";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Coins, Crown, Flame, Layers, Lock, Package, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { renaissanceStateQuery, RENAISSANCE_RARITIES } from "@/lib/renaissance-state.beta2";

const RANKS = [
  { roman: "I", title: "L’Héritier", zen: 50000, bonus: 10, collection: [25,20,15,10,5,2], boosters: 2000, free: "0,01", zenkai: "0,02", reward: "Emblème et titre exclusifs" },
  { roman: "II", title: "L’Immortel", zen: 100000, bonus: 20, collection: [30,25,20,15,8,4], boosters: 3000, free: "0,02", zenkai: "0,04", reward: "Emblème, titre et aura de profil" },
  { roman: "III", title: "Le Souverain", zen: 150000, bonus: 30, collection: [40,35,25,20,12,6], boosters: 4000, free: "0,03", zenkai: "0,06", reward: "Emblème, titre, aura et bannière animée" },
  { roman: "IV", title: "L’Apothéose", zen: 250000, bonus: 40, collection: [50,45,35,30,18,10], boosters: 5000, free: "0,04", zenkai: "0,08", reward: "Emblème, titre, aura, bannière et dos de carte animé" },
  { roman: "V", title: "La Légende Éternelle", zen: 500000, bonus: 50, collection: [60,55,45,40,25,15], boosters: 7500, free: "0,05", zenkai: "0,10", reward: "Emblème, titre, aura, bannière, dos animé et profil ultime" },
] as const;
const RARITIES = ["Communes", "Peu communes", "Rares", "Épiques", "Légendaires", "Mythiques"] as const;
const fmt = (n: number) => n.toLocaleString("fr-FR");

export function RenaissancePage() {
  const { session } = useAuth();
  const state = useQuery({ ...renaissanceStateQuery(session?.user.id ?? ""), enabled: !!session });
  const [selection, setSelection] = useState<{ userId: string; index: number } | null>(null);
  const data = session && !state.isError ? state.data ?? null : null;
  const userId = session?.user.id ?? "";
  const selected = selection?.userId === userId ? selection.index : (data ? Math.min(data.rang_actuel, 4) : 0);
  const rank = RANKS[selected]!;
  // Le rang consulte pilote uniquement l'affichage, jamais l'eligibilite reelle.
  const eveilSelected = selected === 1;
  const mangaChapter = selected === 0 ? "ascension" : eveilSelected ? "eveil" : "both";
  const isNext = data !== null && data.rang_suivant === selected + 1;
  const quote = useQuery({ ...renaissanceQuoteV5Query(userId), enabled: !!session && isNext && !state.isFetching });
  const q = isNext && data && !state.isFetching && !quote.isFetching && !quote.isError && quote.data
    && quote.data.rang_actuel === data.rang_actuel && quote.data.rang_suivant === data.rang_suivant
    && (!quote.data.conditions_remplies || (data.conditions_remplies && quote.data.copies_verrouillees === 0))
    ? quote.data : undefined;
  const protectedFavorites = q?.groupes.reduce(
    (total, group) => total + (group.category === "favorite" ? group.copies : 0), 0
  ) ?? 0;
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [executing, setExecuting] = useState(false);
  const [cinematic, setCinematic] = useState<RenaissanceReceipt | null>(null);
  const [executionMessage, setExecutionMessage] = useState("");
  const pendingKey = "zenkai-renaissance-pending:" + userId;
  const [pendingVersion, refreshPending] = useState(0);
  const saved = userId && typeof window !== "undefined" ? (() => { try { return localStorage.getItem(pendingKey); } catch { return null; } })() : null;
  const canExecute = !!userId && !cinematic && !executing && (!!saved || (!!q?.execution_enabled && !!q.conditions_remplies && !!q.quote_token && q.rang_suivant !== null && q.copies_sacrifiables > 0));
  async function accomplishRenaissance() {
    if (!canExecute || busy.current) return;
    busy.current = true;
    setExecuting(true);
    try {
      const existing = localStorage.getItem(pendingKey);
      let pending;
      if (existing) {
        pending = JSON.parse(existing);
        if (!window.confirm("Reprendre la requête Renaissance précédente, sans créer de nouveau sacrifice ?")) return;
      } else {
        if (!q?.execution_enabled || !q.conditions_remplies || !q.quote_token || q.rang_suivant === null) return;
        if (!window.confirm("Sacrifier définitivement " + q.copies_sacrifiables + " cartes et revenir au niveau 1 ?")) return;
        pending = { requestId: crypto.randomUUID(), rank: q.rang_suivant, token: q.quote_token, copies: q.copies_sacrifiables };
        localStorage.setItem(pendingKey, JSON.stringify(pending));
      }
      if (typeof pending.requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pending.requestId)) throw new Error("Requête invalide");
      const result = await executeRenaissanceV5(userId, pending.requestId, pending.rank, pending.token);
      if (!result || typeof result !== "object" || Array.isArray(result) || result["rang"] !== pending.rank) throw new Error("Reçu invalide");
      for (const field of ["copies_sacrifiees","zen_credites","zen_differes","bonus_boosters"]) {
        const n = result[field];
        if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0) throw new Error("Reçu incohérent");
      }
      if (typeof pending.copies === "number" && result["copies_sacrifiees"] !== pending.copies) throw new Error("Nombre de copies incohérent");
      localStorage.removeItem(pendingKey);
      setExecutionMessage("Renaissance accomplie !");
      setCinematic({ userId, rank: pending.rank, title: RANKS[pending.rank - 1]!.title, copies: Number(result["copies_sacrifiees"]), zen: Number(result["zen_credites"]), deferred: Number(result["zen_differes"]), boosters: Number(result["bonus_boosters"]) });
      setSelection(null);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ZK001") {
        localStorage.removeItem(pendingKey);
        setExecutionMessage("Devis obsolète. Vérifie ton nouveau devis avant de confirmer.");
      } else {
        setExecutionMessage("Exécution non confirmée. Reprends la requête précédente.");
      }
    } finally {
      refreshPending(pendingVersion + 1);
      busy.current = false;
      setExecuting(false);
      await queryClient.invalidateQueries();
    }
  }
  const cycle = data?.boosters_cycle ?? null;
  const cycleReady = isNext && cycle !== null && cycle >= rank.boosters;
  const level = data?.niveau ?? null;
  const transactionsClear = data !== null && data.ventes_actives === 0 && data.encheres_engagees === 0 && data.echanges_en_cours === 0;
  const levelReady = level !== null && level >= 350;
  const progress = level === null ? 0 : Math.min(100, Math.max(0, level / 350 * 100));

  return (
    <div className="relative mx-auto max-w-6xl space-y-5 px-3 py-6 sm:px-6 sm:py-10">
      {cinematic && cinematic.userId === userId && <RenaissanceCinematic receipt={cinematic} onClose={() => setCinematic(null)} />}
      <section className="relative isolate overflow-hidden rounded-3xl border border-violet-500/35 bg-[#100c19] px-4 py-8 text-center shadow-[0_0_45px_#7c3aed18] sm:py-12">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,#6d28d94d,transparent_65%)]" />
        <p className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-950/60 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-violet-200"><Sparkles className="size-3" /> Renaissance Zenkai</p>
        <div aria-hidden className="relative mx-auto mt-5 grid size-24 place-items-center rounded-full border border-violet-400/50 bg-violet-950/70 shadow-[0_0_45px_#a855f74d]"><div className="absolute inset-2 rotate-45 rounded-2xl border border-violet-400/40" /><Flame className="size-12 text-violet-200 drop-shadow-[0_0_12px_#a855f7]" /></div>
        <h1 className="mt-5 font-display text-2xl font-black uppercase tracking-wide text-violet-100 sm:text-4xl">Renaissance Zenkai</h1>
        <p className="mt-3 text-sm text-violet-200/80 sm:text-base">La fin d’une collection. Le début d’une légende.</p>
        <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">Atteins le niveau 350, reconstruis ta collection à chaque cycle et débloque cinq rangs de prestige.</p>
        <p className="mt-5 text-xs font-semibold text-violet-300">Rang personnel : {data ? (data.rang_actuel === 0 ? "0" : RANKS[data.rang_actuel - 1]!.roman) : "Non chargé"}</p>
      </section>

      <section aria-labelledby="renaissance-rangs" className="rounded-2xl border border-violet-400/20 bg-card/60 p-4 sm:p-5">
        <h2 id="renaissance-rangs" className="text-base font-bold text-violet-100">Les cinq Ascensions</h2>
        <p className="mt-1 text-xs text-muted-foreground">Sélectionne un rang pour consulter ses futures conditions et récompenses.</p>
        <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-3">
          {RANKS.map((item, index) => (
            <button key={item.roman} type="button" aria-pressed={selected === index} aria-label={`Ascension ${item.roman} — ${item.title}`} onClick={() => setSelection({ userId, index })} className={`min-w-0 rounded-xl border px-1 py-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 sm:px-3 sm:py-5 ${selected === index ? "border-violet-400 bg-violet-950/70 text-violet-100 shadow-[0_0_18px_#a855f726]" : "border-border bg-background/50 text-muted-foreground hover:border-violet-500/50"}`}>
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
          <p className="mt-1 text-xs text-muted-foreground">{isNext ? "Données réelles du compte. Conditions du prochain rang vérifiées par le serveur." : "Simulation du rang sélectionné à partir de la collection actuelle. Aucun autre cycle ne peut être validé."}</p>
          {data && data.rang_suivant === null && <p className="mt-3 text-sm font-bold text-violet-200">Rang V atteint · aucune Renaissance supplémentaire.</p>}
          {data && isNext && <p className={`mt-3 text-sm font-semibold ${data.conditions_remplies ? "text-emerald-300" : "text-violet-200"}`}>{data.conditions_remplies ? "Conditions du prochain rang remplies" : "Conditions du prochain rang non remplies"}</p>}
          <div className="mt-5 rounded-xl border border-violet-400/20 bg-violet-950/25 p-3">
            <div className="flex items-center justify-between gap-2 text-sm"><span className="font-semibold">Niveau maximum</span><span className={levelReady ? "font-bold text-emerald-300" : "font-bold text-violet-200"}>{level === null ? (state.isError ? "Indisponible" : "Non chargé") : `${level} / 350`}</span></div>
            {level !== null && <div role="progressbar" aria-label="Niveau vers la Renaissance" aria-valuemin={0} aria-valuemax={350} aria-valuenow={Math.min(350, level)} className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${levelReady ? "bg-emerald-400" : "bg-gradient-to-r from-violet-600 to-fuchsia-400"}`} style={{ width: `${progress}%` }} /></div>}
            {levelReady && <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300"><CheckCircle2 className="size-4" /> Condition de niveau atteinte</p>}
          </div>
          {state.isError && <p role="alert" className="mt-3 text-xs text-amber-200">Progression indisponible. Aucune condition ne peut être confirmée.</p>}
          {session && <button type="button" disabled={state.isFetching} onClick={() => void state.refetch()} className="mt-3 rounded-lg border border-violet-400/20 px-3 py-1.5 text-xs text-violet-200 disabled:opacity-50">{state.isFetching ? "Chargement…" : "Actualiser ma progression"}</button>}
          <dl className="mt-4 divide-y divide-white/5">
            {RARITIES.map((rarity, index) => {
              const counts = data?.collection.find(item => item.rarete === RENAISSANCE_RARITIES[index]);
              const target = rank.collection[index]!;
              const required = counts ? Math.ceil(counts.total * target / 100) : null;
              const ready = counts !== undefined && counts.total > 0 && required !== null && counts.possedees >= required;
              const percent = counts && counts.total > 0 ? 100 * counts.possedees / counts.total : null;
              return <div key={rarity} className="py-2.5 text-sm">
                <dt className="font-medium">{rarity}</dt>
                <dd className="mt-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Objectif : <span className="font-semibold text-violet-200">{target} %</span></span>
                    {counts && percent !== null && required !== null ? <span className={ready ? "text-xs font-semibold text-emerald-300" : "text-xs font-semibold text-violet-200"}>{ready ? "Seuil atteint" : `${fmt(required - counts.possedees)} manquantes`}</span> : <span className="text-xs text-muted-foreground">Non évalué</span>}
                  </div>
                  {counts && percent !== null && <>
                    <div className="flex justify-between gap-2 text-xs"><span>{fmt(counts.possedees)} / {fmt(counts.total)}</span><span>{percent.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} % possédées</span></div>
                    <div role="progressbar" aria-label={`Collection ${rarity}`} aria-valuemin={0} aria-valuemax={counts.total} aria-valuenow={counts.possedees} className="relative h-2 rounded-full bg-white/10"><div className={`h-full rounded-full ${ready ? "bg-emerald-400" : "bg-gradient-to-r from-violet-600 to-fuchsia-400"}`} style={{ width: `${percent}%` }} /><span aria-hidden className="absolute inset-y-[-2px] w-0.5 -translate-x-1/2 rounded bg-amber-300" style={{ left: `${target}%` }} /></div>
                  </>}
                </dd>
              </div>;
            })}
            <div className="py-2.5 text-sm"><dt>Boosters du cycle</dt><dd className="mt-1 text-right">
              {isNext && cycle !== null ? <>
                <span className={cycleReady ? "font-semibold text-emerald-300" : "font-semibold text-violet-200"}>{fmt(cycle)} / {fmt(rank.boosters)}</span>
                <div role="progressbar" aria-label="Boosters vers la Renaissance" aria-valuemin={0} aria-valuemax={rank.boosters} aria-valuenow={Math.min(cycle, rank.boosters)} className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${cycleReady ? "bg-emerald-400" : "bg-gradient-to-r from-violet-600 to-fuchsia-400"}`} style={{ width: `${Math.min(100, cycle / rank.boosters * 100)}%` }} /></div>
                <p className="mt-1 text-xs text-muted-foreground">{cycleReady ? "Objectif boosters atteint" : `${fmt(rank.boosters - cycle)} boosters manquants`}</p>
              </> : <><span className="font-semibold text-violet-200">{fmt(rank.boosters)}</span><span className="ml-2 text-[10px] text-muted-foreground">Non évalué</span></>}
            </dd></div>
            <div className="py-2.5 text-sm"><dt>Boosters historiques</dt><dd className="mt-1 text-right font-semibold text-violet-200">{data ? fmt(data.boosters_historiques) : "Non évalué"}</dd><p className="mt-1 text-xs text-muted-foreground">{data?.rang_actuel === 0 ? "Les boosters historiques comptent pour la première Renaissance." : "Historique conservé indépendamment du compteur de cycle."}</p></div>
            <div className="py-2.5 text-sm"><dt>Ventes, enchères et échanges en cours</dt><dd className="mt-1 text-right"><span className={transactionsClear ? "font-semibold text-emerald-300" : "font-semibold text-violet-200"}>{data ? (transactionsClear ? "Aucun" : "Transactions en cours") : "Non évalué"}</span>{data && <div className="mt-1 text-xs text-muted-foreground">Ventes : {fmt(data.ventes_actives)} · Enchères : {fmt(data.encheres_engagees)} · Échanges : {fmt(data.echanges_en_cours)}</div>}</dd></div>
          </dl>
        </section>
        <section aria-labelledby="renaissance-recompenses" className="rounded-2xl border border-violet-400/20 bg-card/60 p-4 sm:p-5">
          <h2 id="renaissance-recompenses" className="font-bold text-violet-100">Récompenses prévues · {rank.roman}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Récompenses obtenues après validation du sacrifice.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-amber-400/20 bg-amber-950/15 p-3 text-center"><Coins className="mx-auto size-7 text-amber-300" /><p className="mt-2 text-lg font-black text-amber-200">{fmt(rank.zen)}</p><p className="text-xs text-muted-foreground">Zen</p></div>
            <div className="rounded-xl border border-violet-400/20 bg-violet-950/20 p-3 text-center"><Package className="mx-auto size-7 text-violet-300" /><p className="mt-2 text-lg font-black text-violet-100">{rank.bonus}</p><p className="text-xs text-muted-foreground">Boosters bonus</p></div>
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-violet-400/20 p-3"><Crown className="size-6 shrink-0 text-violet-300" /><p className="text-sm font-semibold">{rank.reward}</p></div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0 text-violet-300" /> Aucune carte Manga garantie. Les récompenses ne réservent aucun exemplaire.</p>
        </section>
      </div>

      {selected === 3 ? (mangaEterniteEnabled && userId ? <MangaCollectionPanel userId={userId} chapter="eternite" /> : <MangaEternitePreview />) : selected === 2 ? (mangaApotheoseEnabled && userId ? <MangaCollectionPanel userId={userId} chapter="apotheose" /> : <MangaApotheosePreview />) : <section className="relative isolate overflow-hidden rounded-2xl border border-violet-500/40 bg-[#151022] p-4 sm:p-6">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_right,#7c3aed30,transparent_70%)]" />
        <div className="flex items-center gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-xl border border-violet-400/40 bg-violet-950/50"><Layers className="size-6 text-violet-200" /></div><div><h2 className="font-display text-lg font-black text-violet-100 sm:text-xl">{eveilSelected ? "Éveil Manga" : "Ascension Manga"}</h2><p className="text-xs text-violet-300">{eveilSelected ? "Volume II" : "Volume I"} · 20 illustrations sélectionnées</p></div></div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Éditions limitées mondialement, numéros de série uniques et aucun doublon personnel. Obtention naturelle dans les boosters compatibles après la {eveilSelected ? "deuxième" : "première"} Renaissance.</p>
        <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-violet-400/20 bg-black/20 p-3"><p className="text-xs text-muted-foreground">Packs gratuits · rang {rank.roman}</p><p className="mt-1 text-2xl font-black text-violet-200">{eveilSelected ? "0,01" : rank.free} %</p></div><div className="rounded-xl border border-violet-400/20 bg-black/20 p-3"><p className="text-xs text-muted-foreground">Pack Zenkai · rang {rank.roman}</p><p className="mt-1 text-2xl font-black text-violet-200">{eveilSelected ? "0,02" : rank.zenkai} %</p></div></div>
        <p className="mt-3 text-xs text-muted-foreground">Taux globaux prévus par booster éligible. Aucun tirage Manga au rang 0. Pas de garantie ni de pity Manga.</p>
        {userId && <MangaCollectionPanel userId={userId} chapter={mangaChapter} />}
      </section>}

      <section className="rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-bold text-amber-200"><ShieldCheck className="size-5" /> Le sacrifice de la Renaissance</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Lors d’une future Renaissance, les cartes non protégées seront recyclées contre des Zen et le joueur repartira au niveau 1. Les Secrètes, les Ascensions Manga et les cartes événementielles protégées seront conservées. Les montants et protections exacts seront validés côté serveur.</p>
        {isNext && <div className="mt-4 space-y-3" aria-label="Devis du sacrifice">
          {q ? <>
            <p className="text-lg font-bold text-amber-200">Compensation estimée : {fmt(q.zen_total)} Zen</p>
            <p className="text-sm">{fmt(q.copies_sacrifiables)} copies sacrifiables · {fmt(q.copies_protegees)} copies conservées</p>
            <div className="rounded-lg border border-amber-400/20 bg-amber-950/15 p-3 text-sm">
              <p className="flex items-center justify-between gap-2 font-semibold text-amber-200"><span>Favoris protégés</span><span>{fmt(protectedFavorites)}</span></p>
              <p className="mt-1 text-xs text-muted-foreground">{protectedFavorites > 0
                ? "Un exemplaire par carte favorite protégée, en priorité sa forme transcendée. Les doublons suivent les règles habituelles. Aucun Zen de sacrifice pour les exemplaires conservés."
                : "Aucune protection supplémentaire liée aux favoris dans ce devis serveur."}</p>
            </div>
            <dl className="grid gap-2 rounded-lg border border-amber-400/20 bg-background/30 p-3 text-sm">
              <div className="flex justify-between gap-2"><dt>Zen de prestige</dt><dd className="font-semibold">{fmt(q.zen_prestige)} Zen</dd></div>
              <div className="flex justify-between gap-2"><dt>Boosters bonus de prestige</dt><dd className="font-semibold">{fmt(q.bonus_boosters)}</dd></div>
              <div className="flex justify-between gap-2 border-t border-white/10 pt-2 font-bold text-amber-200"><dt>Total estimé</dt><dd>{fmt(q.zen_total_v5)} Zen</dd></div>
              <div className="flex justify-between gap-2 text-xs"><dt>Zen créditables (total)</dt><dd>{fmt(q.zen_creditable_v5)}</dd></div>
              <div className="flex justify-between gap-2 text-xs"><dt>Zen différés (total)</dt><dd>{fmt(q.zen_differe_v5)}</dd></div>
            </dl>
            {data?.conditions_remplies && !q.conditions_remplies && <p role="status" className="text-xs text-amber-200">Le devis serveur indique une condition supplémentaire non remplie.</p>}
            <p className="text-xs">Copies verrouillées : {fmt(q.copies_verrouillees)}. {q.copies_verrouillees > 0 ? "Transactions bloquantes : montant théorique uniquement." : "Montant théorique, sans bonus VIP ni XP."}</p>
            <dl className="divide-y divide-white/10">{q.groupes.map(g => <div key={g.category+g.rarity} className="flex justify-between gap-2 py-2 text-xs"><dt>{({classic:"Classique",duo:"Duo",exclusive:"Transcendance",awakened:"Éveillée",event:"Événement",secret:"Secrète",inactive:"Inactive",outside_packs:"Hors booster",favorite:"Favori protégé"} as Record<string,string>)[g.category]} · {g.rarity} · {fmt(g.copies)} copies</dt><dd>{fmt(g.zen)} Zen</dd></div>)}</dl>
          </> : <p role="status" className="text-xs text-amber-200">{quote.isFetching || state.isFetching ? "Chargement du devis…" : "Devis indisponible ou incohérent."}</p>}
          <button type="button" disabled={quote.isFetching || state.isFetching} onClick={() => void quote.refetch()} className="rounded-lg border border-amber-400/20 px-3 py-1.5 text-xs">Actualiser mon devis</button>
        </div>}
        <button type="button" disabled={!canExecute} onClick={() => void accomplishRenaissance()} className={"mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-all " + (canExecute ? "cursor-pointer border-violet-400 bg-gradient-to-r from-violet-700 to-fuchsia-600 text-white shadow-[0_0_25px_#a855f750] hover:brightness-125 active:scale-[0.99]" : "cursor-not-allowed border-violet-400/20 bg-violet-950/40 text-violet-200/40")}>{canExecute ? <Flame className="size-5" /> : <Lock className="size-4" />} {saved ? "Reprendre ma Renaissance" : "Accomplir ma Renaissance"}</button>
        <p className="mt-2 text-center text-xs text-muted-foreground">{executionMessage || (canExecute ? "Attention : le sacrifice est irréversible." : "Renaissance indisponible : vérifie les conditions et le devis.")}</p>
      </section>
    </div>
  );
}
