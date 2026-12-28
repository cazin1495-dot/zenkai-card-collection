import { useBeta2Missions } from "@/hooks/use-beta2-missions";
import { mangaPreviewEnabled } from "@/lib/manga-preview";
import { MangaCollectionPanel } from "@/components/MangaCards";
import { useSecretQuests } from "@/hooks/use-secret-quests";
import { SECRET_QUESTS } from "@/lib/quests";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { gameQuery } from "@/lib/game";
import type { Beta2ClaimFeedback } from "@/lib/mission-rewards.beta2";
import {
  claimBeta2Mission,
  claimAllBeta2Missions,
  claimBeta2DailyLogin,
} from "@/lib/missions.beta2";
import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trophy, Coins, Package } from "lucide-react";
import { toast } from "sonner";
import { notifyGameSuccess } from "@/lib/game-notify";
import { notificationScope } from "@/lib/notifications";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { usePlayerProfileUsername } from "@/hooks/use-player-profile-username";
import { onlineMissionQuery } from "@/lib/game";
import { MAX_LEVEL, MILESTONES, xpRequired, REWARD_LABELS } from "@/lib/economy";
import { LocalLevel } from "@/components/LocalLevel";
import { useLevel } from "@/hooks/use-level";
import { MissionsPanel } from "@/components/MissionsPanel";
import { useQuests } from "@/hooks/use-quests";
import { availableQuestCount, claimAllQuests } from "@/lib/quests";




const beta2 = import.meta.env.MODE === "beta2";

const useEveilQuests = beta2
  ? (_id: string | null) => ({ state: null, error: false })
  : useQuests;

export function MissionsPage() {
  const { session, guest } = useAuth();
  const usernameStatus = usePlayerProfileUsername();
  const userId = session?.user.id ?? "";
  const queryClient = useQueryClient();
  const game = useQuery({ ...onlineMissionQuery(userId), enabled: !beta2 && !!session, refetchInterval: 30_000 });

  const guestQuests = useEveilQuests(null);

  const onlineMissions = useBeta2Missions(userId, beta2 && !!session);

  const missionLock = useRef(false);

  async function runOnlineClaim(
    id: string,
    action: () => Promise<Beta2ClaimFeedback>
  ) {
    if (!userId || missionLock.current ||
        onlineMissions.isError || !onlineMissions.data) return;

    missionLock.current = true;
    setPending(id);

    try {
      const current = await getBeta2Client().auth.getSession();

      if (current.error ||
          current.data.session?.user.id !== userId) {
        throw new Error("Session indisponible.");
      }

      const feedback = await action();
      if (feedback.tone === "info") toast.info(feedback.message);
      else toast.success(feedback.message);
    } catch {
      toast.error("Récompense non confirmée. Réessaie.");
    } finally {
      try {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["beta2-missions", userId],
          }),
          queryClient.invalidateQueries({
            queryKey: gameQuery(userId).queryKey,
          }),
          queryClient.invalidateQueries({
            queryKey: ["profile", userId],
          }),
          queryClient.invalidateQueries({
            queryKey: ["beta2-notifications", userId],
          }),
        ]);
      } finally {
        missionLock.current = false;
        setPending(null);
      }
    }
  }
  const localLevel = useLevel();
  const [pending, setPending] = useState<string | null>(null);
   const state = game.data ?? null;
    const totalReady = beta2
    ? onlineMissions.data?.ready ?? 0
    : guestQuests.state
      ? availableQuestCount(guestQuests.state)
      : 0;

   async function claimAll() {
    if (beta2) {
      return runOnlineClaim("all", claimAllBeta2Missions);
    }

    if (pending) return;
    setPending("all");
    try {
      const result = claimAllQuests([null]);

      if (result.count === 0) {
        toast.error("Aucune mission disponible à réclamer.");
        return;
      }

      notifyGameSuccess(notificationScope(session?.user.id ?? null, guest), "missions",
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
    <section aria-label={beta2 ? "Profil joueur" : "Profil local"} className="mt-6 rounded-xl border border-amber-400/25 bg-violet-950/20 p-5"><LocalLevel /></section>
    <div className="mt-6">
          <Button variant="hero" className="min-h-11" disabled={!!pending || totalReady === 0 ||
            (beta2 ? onlineMissions.isError || !onlineMissions.data
              : !guestQuests.state || guestQuests.error)} onClick={claimAll}>
        {pending === "all" ? "Réclamation en cours…" : `Tout réclamer (${totalReady})`}
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">{beta2 ? "Réclame toutes tes missions disponibles sur ton compte. Le bonus de connexion reste séparé." : "Réclame toutes tes missions locales disponibles. Le bonus de connexion reste séparé."}</p>
      {guestQuests.error && <p role="alert" className="mt-2 text-sm text-destructive">Missions locales indisponibles : vérifie le stockage avant de tout réclamer.</p>}
    </div>
    {beta2 && onlineMissions.isError && (
      <Button variant="glass"
        onClick={() => onlineMissions.refetch()}>
        Réessayer le chargement des missions
      </Button>
    )}

    <MissionsPanel
      accountId={session?.user.id ?? null}
      claimingAll={pending === "all"}
      online={beta2 ? {
        data: onlineMissions.data,
        error: onlineMissions.isError,
        pending: !!pending,
        claimDaily: () => {
          void runOnlineClaim("daily", claimBeta2DailyLogin);
        },
        claimMission: id => {
          void runOnlineClaim(id, () => claimBeta2Mission(id));
        },
      } : undefined}
    />
    {beta2 && <OnlineSecretsPanel />}
    {mangaPreviewEnabled && userId && <MangaCollectionPanel key={userId} userId={userId} />}
    <section aria-label={beta2 ? "Paliers majeurs" : "Paliers majeurs locaux"} className="mt-8 border-t border-border py-8"><h2 className="text-xl font-bold">Les {MILESTONES.length} paliers majeurs de Zenkai</h2><p className="mt-2 text-xs text-muted-foreground">Niveau classique · +100 Zen et +1 Booster classique</p><div className="mt-5 grid gap-x-8 sm:grid-cols-2">{MILESTONES.map(([level, title, reward]) => <div key={level} className="flex items-start gap-4 border-b border-border py-5"><span className={`grid size-11 shrink-0 place-items-center rounded-md border border-border text-sm font-bold ${localLevel.level !== null && localLevel.level >= level ? "bg-accent text-accent-foreground" : "bg-foreground/5 text-muted-foreground"}`}>{level}</span><div className="min-w-0"><h3 className="text-sm font-semibold">{title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{reward}</p></div>{localLevel.level !== null && localLevel.level >= level && <Check className="ml-auto size-4 shrink-0 text-accent" />}</div>)}</div></section>
    {!beta2 && <details className="mt-10 border-t border-border pt-5">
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
      <p className="mt-2 text-xs text-muted-foreground">{state.level === MAX_LEVEL ? "Niveau maximum serveur atteint" : `${state.xp.toLocaleString("fr-FR")} / ${xpGoal.toLocaleString("fr-FR")} XP`}</p>
    </section>}
        <section className="py-8">
      <h2 className="text-xl font-bold">Missions quotidiennes</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Les missions quotidiennes et leurs récompenses sont désormais
        regroupées dans le panneau principal ci-dessus.
      </p>
    </section>
    {state && Object.values(state.reward_packs).some(count => count > 0) && <section className="pb-8"><h2 className="text-xl font-bold">Récompenses disponibles</h2><div className="mt-4 flex flex-wrap gap-3">{Object.entries(state.reward_packs).filter(([, count]) => count > 0).map(([key, count]) => <Button key={key} variant="transcend" asChild><Link to="/">{REWARD_LABELS[key]} ×{count}<Package className="size-4" /></Link></Button>)}</div></section>}
    </details>}
  </div>;
}
function OnlineSecretsPanel(){
 const {state,error}=useSecretQuests();
 return <section className="mt-8 rounded-2xl border border-violet-400/25 bg-violet-950/20 p-4"><h2 className="text-xl font-bold">Missions secrètes</h2><p className="mt-2 text-xs text-muted-foreground">{error?"Succès indisponibles":state?`${state.claimed.length} / ${SECRET_QUESTS.length} découverts`:"Chargement…"}</p>
 {state&&!error&&<div className="mt-4 grid gap-2 sm:grid-cols-2">{SECRET_QUESTS.map(q=><div key={q.id} className="rounded-xl border border-border p-3">{state.claimed.includes(q.id)?<><p className="font-bold text-amber-300">{q.name}</p><p className="text-xs text-muted-foreground">{q.action}</p></>:<p className="text-sm text-muted-foreground">🔒 Mission inconnue</p>}</div>)}</div>}
 </section>;
}
