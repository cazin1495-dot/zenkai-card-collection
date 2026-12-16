import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { gameQuery } from "@/lib/game";
import type { Beta2ClaimFeedback } from "@/lib/mission-rewards.beta2";
import {
  readBeta2Missions,
  claimBeta2Mission,
  claimAllBeta2Missions,
  claimBeta2DailyLogin,
} from "@/lib/missions.beta2";

export function Beta2MissionsPanel() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const client = useQueryClient();
  const lock = useRef(false);
  const [pending, setPending] = useState(false);

  const state = useQuery({
    queryKey: ["beta2-missions", userId],
    queryFn: readBeta2Missions,
    enabled: !!userId,
    refetchInterval: 60000,
  });

  async function claim(action: () => Promise<Beta2ClaimFeedback>) {
    if (!userId || lock.current || state.isError) return;

    lock.current = true;
    setPending(true);

    try {
      const feedback = await action();
      if (feedback.tone === "info") toast.info(feedback.message);
      else toast.success(feedback.message);
    } catch {
      toast.error("Récompense non confirmée. Actualise ta progression.");
    } finally {
      try {
        await Promise.all([
          state.refetch(),
          client.invalidateQueries({
            queryKey: gameQuery(userId).queryKey,
          }),
          client.invalidateQueries({
            queryKey: ["profile", userId],
          }),
          client.invalidateQueries({
            queryKey: ["beta2-notifications", userId],
          }),
        ]);
      } finally {
        lock.current = false;
        setPending(false);
      }
    }
  }

  if (!session) {
    return <p className="p-8">Connecte-toi pour accéder à ton Éveil.</p>;
  }

  if (state.isError) {
    return <div className="p-8">
      <p role="alert">Progression serveur indisponible.</p>
      <Button variant="link" onClick={() => state.refetch()}>
        Réessayer
      </Button>
    </div>;
  }

  if (!state.data) {
    return <p className="p-8">Chargement de ta progression…</p>;
  }

  const { game, missions, ready, login } = state.data;
  const alreadyClaimed = login["claimed"] === true;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <h1 className="font-display text-3xl font-black text-primary">
        Éveil Zenkai
      </h1>

      <section className="grid grid-cols-3 gap-3 rounded-2xl border border-primary/30 bg-surface p-4">
        <div>
          <p className="text-xs text-muted-foreground">Niveau</p>
          <strong>{game.level}</strong>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">XP</p>
          <strong>{game.xp.toLocaleString("fr-FR")}</strong>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Zen</p>
          <strong>{game.coins.toLocaleString("fr-FR")}</strong>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-amber-400/30 bg-surface p-4">
        <h2 className="font-bold text-amber-300">
          Bonus de connexion journalier
        </h2>

        {typeof login["streak"] === "number" &&
          <p>Série : {login["streak"]}/7 jours</p>}

        <Button
          variant="hero"
          disabled={pending || alreadyClaimed}
          onClick={() => claim(claimBeta2DailyLogin)}
        >
          {alreadyClaimed
            ? "Réclamé aujourd'hui"
            : "Réclamer le bonus du jour"}
        </Button>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          Missions et succès
        </h2>

        <Button
          variant="hero"
          disabled={pending || ready === 0}
          onClick={() => claim(claimAllBeta2Missions)}
        >
          Tout réclamer ({ready})
        </Button>
      </div>

      {[true, false].map(daily => (
        <section key={String(daily)} className="space-y-2">
          <h3 className="font-bold text-amber-300">
            {daily ? "Missions du jour" : "Succès collection"}
          </h3>

          {missions.filter(m => m.daily === daily).map(m => (
            <article key={m.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-surface p-3">
              <div>
                <p className="font-semibold">{m.label}</p>
                <p className="text-xs text-muted-foreground">
                  {Math.min(m.progress, m.target)}/{m.target}
                  {" · "}+{m.reward} Zen
                  {" · "}+{m.xp} XP
                </p>
              </div>

              <Button
                size="sm"
                variant="glass"
                disabled={pending || m.claimed || m.progress < m.target}
                onClick={() => claim(() => claimBeta2Mission(m.id))}
              >
                {m.claimed ? "Réclamée" : "Réclamer"}
              </Button>
            </article>
          ))}
        </section>
      ))}
    </main>
  );
}
