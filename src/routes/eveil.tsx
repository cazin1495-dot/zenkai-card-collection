import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trophy, Coins, Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { usePlayerProfileUsername } from "@/hooks/use-player-profile-username";
import { onlineMissionQuery } from "@/lib/game";
import { MAX_LEVEL, MILESTONES, xpRequired, REWARD_LABELS } from "@/lib/economy";
import { LocalLevel } from "@/components/LocalLevel";
import { MissionsPanel } from "@/components/MissionsPanel";
import { useQuests } from "@/hooks/use-quests";
import { availableQuestCount, claimAllQuests } from "@/lib/quests";


export const Route = createFileRoute("/eveil")({
  head: () => ({ meta: [
    { title: "Missions & Niveaux — ZENKAI" },
    { name: "description", content: "Réclame tes missions et succès, gagne des Zen locaux et progresse en XP." },
    { property: "og:title", content: "Missions & Niveaux — ZENKAI" },
    { property: "og:description", content: "Tes récompenses quotidiennes et les dix paliers de progression ZENKAI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: MissionsPage,
});

export function MissionsPage() {
  const { session } = useAuth();
  const usernameStatus = usePlayerProfileUsername();
  const userId = session?.user.id ?? "";
  const queryClient = useQueryClient();
  const game = useQuery({ ...onlineMissionQuery(userId), enabled: !!session, refetchInterval: 30_000 });

  const guestQuests = useQuests(null);
  const [pending, setPending] = useState<string | null>(null);
   const state = game.data ?? null;
    const totalReady = guestQuests.state
    ? availableQuestCount(guestQuests.state)
    : 0;

   async function claimAll() {
    if (pending) return;
    setPending("all");
    try {
      const result = claimAllQuests([null]);

      if (result.count === 0) {
        toast.error("Aucune mission disponible à réclamer.");
        return;
      }

      toast.success(
        `Missions réclamées : +${result.zen} Zen · +${result.xp} XP`
      );

      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Impossible de réclamer les missions."
      );
    } finally {
      setPending(null);
    }
  }

  const xpGoal = Math.max(1, xpRequired(state?.level ?? 1) || 100);
  return <div className="game-page mx-auto max-w-6xl px-4 py-8 sm:px-6">
    <p className="game-eyebrow"><Trophy className="size-4" /> PROGRESSION DU JOUEUR</p>
    <h1 className="mt-3 text-3xl font-black sm:text-4xl">Missions & Niveaux</h1>
    <section aria-label="Profil local" className="mt-6 rounded-xl border border-amber-400/25 bg-violet-950/20 p-5"><LocalLevel /></section>
    <div className="mt-6">
          <Button variant="hero" className="min-h-11" disabled={!!pending || totalReady === 0 || !guestQuests.state || guestQuests.error} onClick={claimAll}>
        {pending === "all" ? "Réclamation en cours…" : `Tout réclamer (${totalReady})`}
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">Réclame toutes tes missions locales disponibles. Le bonus de connexion reste séparé.</p>
      {guestQuests.error && <p role="alert" className="mt-2 text-sm text-destructive">Missions locales indisponibles : vérifie le stockage avant de tout réclamer.</p>}
    </div>
    <MissionsPanel accountId={session?.user.id ?? null} claimingAll={pending === "all"} />
    <details className="mt-10 border-t border-border pt-5">
    <summary className="cursor-pointer text-lg font-bold">Progression et missions du compte en ligne</summary>
    <p className="mt-2 text-sm text-muted-foreground">Cette progression serveur, ses Coins et ses récompenses sont distincts du niveau, des missions et des Zen locaux ci-dessus.</p>
    
    {game.isError && <div role="alert" className="mt-5 flex items-center gap-3 text-sm text-destructive">Le profil n’a pas pu être chargé.<Button variant="glass" size="sm" onClick={() => game.refetch()}>Réessayer</Button></div>}
    {session && !state && !game.isError && <p className="mt-6 text-sm text-muted-foreground">Chargement du profil…</p>}
    {state && <section className="mt-7 border-y border-border py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs uppercase text-muted-foreground">{usernameStatus.username ?? (usernameStatus.isError ? "Pseudo indisponible" : "Choisir un pseudo")}</p><h2 className="mt-2 font-display text-2xl font-bold">Niveau {state.level}<span className="ml-2 text-sm text-muted-foreground">/ {MAX_LEVEL}</span></h2></div>
        <div className="flex items-center gap-5 text-sm font-semibold"><span className="flex items-center gap-2 text-rarity-legendaire"><Coins className="size-4" />{(state.coins ?? 0).toLocaleString("fr-FR")}</span><span className="flex items-center gap-2 text-accent"><Package className="size-4" />{state.bonus_boosters} bonus</span></div>
      </div>
      <div role="progressbar" aria-label="Progression XP" aria-valuemin={0} aria-valuemax={xpGoal} aria-valuenow={Math.min(state.xp, xpGoal)} className="mt-5 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gradient-primary transition-all" style={{ width: `${state.level === MAX_LEVEL ? 100 : Math.min(100, state.xp / xpGoal * 100)}%` }} /></div>
      <p className="mt-2 text-xs text-muted-foreground">{state.level === MAX_LEVEL ? "Divinité Zenkai · Niveau maximum" : `${state.xp.toLocaleString("fr-FR")} / ${xpGoal.toLocaleString("fr-FR")} XP`}</p>
    </section>}
        <section className="py-8">
      <h2 className="text-xl font-bold">Missions quotidiennes</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Les missions quotidiennes et leurs récompenses sont désormais
        regroupées dans le panneau principal ci-dessus.
      </p>
    </section>
    {state && Object.values(state.reward_packs).some(count => count > 0) && <section className="pb-8"><h2 className="text-xl font-bold">Récompenses disponibles</h2><div className="mt-4 flex flex-wrap gap-3">{Object.entries(state.reward_packs).filter(([, count]) => count > 0).map(([key, count]) => <Button key={key} variant="transcend" asChild><Link to="/">{REWARD_LABELS[key]} ×{count}<Package className="size-4" /></Link></Button>)}</div></section>}
    <section className="border-t border-border py-8"><h2 className="text-xl font-bold">Les 10 paliers majeurs</h2><p className="mt-2 text-xs text-muted-foreground">Niveau classique · +100 Coins et +1 Booster</p><div className="mt-5 grid gap-x-8 sm:grid-cols-2">{MILESTONES.map(([level, title, reward]) => <div key={level} className="flex items-start gap-4 border-b border-border py-5"><span className={`grid size-11 shrink-0 place-items-center rounded-md border border-border text-sm font-bold ${state && state.level >= level ? "bg-accent text-accent-foreground" : "bg-foreground/5 text-muted-foreground"}`}>{level}</span><div className="min-w-0"><h3 className="text-sm font-semibold">{title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{reward}</p></div>{state && state.level >= level && <Check className="ml-auto size-4 shrink-0 text-accent" />}</div>)}</div></section>
    </details>
  </div>;
}