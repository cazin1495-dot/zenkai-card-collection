import type { readBeta2Missions } from "@/lib/missions.beta2";
import { BETA2_DAILY_LOGIN_REWARDS } from "@/lib/mission-rewards.beta2";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { notificationScope } from "@/lib/notifications";
import { notifyGameSuccess } from "@/lib/game-notify";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuests } from "@/hooks/use-quests";
import { getGuestCollection } from "@/lib/guest-collection";
import { cardsQuery, collectionQuery } from "@/lib/queries";
import { availableQuestCount, claimDailyLogin, claimQuest, DAILY_LOGIN_REWARDS, observeQuestCollection, getQuests, questProgress } from "@/lib/quests";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";

export function useMissionData(userId: string | null, enabled = true) {
  const [observationError, setObservationError] = useState(false);
  const { state, error, daily, dailyError } = useQuests(userId);
  const client = useQueryClient();
  const catalog = useQuery(cardsQuery);
  const online = useQuery({ ...collectionQuery(userId ?? ""), enabled: enabled && !!userId });
  const local = useQuery({ queryKey: ["guest-collection"], queryFn: getGuestCollection, enabled: enabled && !userId });
  const copies = enabled ? (userId ? online.data : local.data) : undefined;
  useEffect(() => {
    const refresh = () => { void client.invalidateQueries({ queryKey: ["guest-collection"] }); };
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("zenkai:guest-updated", refresh); window.removeEventListener("storage", refresh); };
  }, [client]);
  useEffect(() => {
    if (!catalog.data || !copies) return;
    try {
      observeQuestCollection(userId, [...catalog.data, ...CUSTOM_TRANSCENDANCE_CARDS.map(customTranscendanceAsCard)], copies);
      setObservationError(false);
    } catch { setObservationError(true); }
  }, [catalog.data, copies, userId]);
  const ready = state ? availableQuestCount(state) : 0;
  return { state, ready, daily, dailyError, error: error || observationError || catalog.isError || (userId ? online.isError : local.isError) };
}

type OnlineMissions = Awaited<ReturnType<typeof readBeta2Missions>>;

type MissionPanelProps = {
  accountId: string | null;
  claimingAll?: boolean;
  online?: {
    data: OnlineMissions | undefined;
    error: boolean;
    pending: boolean;
    claimDaily: () => void;
    claimMission: (id: string) => void;
  } | undefined;
};

export function MissionsPanel(props: MissionPanelProps) {
  if (import.meta.env.MODE === "beta2") {
    return <OnlineMissionsPanel {...props} />;
  }

  return <LegacyMissionsPanel {...props} />;
}

function OnlineMissionsPanel({ online }: MissionPanelProps) {
  const login = online?.data?.login;

  const streak = login?.["streak"];
  const day = login?.["day"];
  const claimed = login?.["claimed"];

  const daily =
    typeof streak === "number" &&
    Number.isInteger(streak) &&
    streak >= 0 && streak <= 7 &&
    typeof day === "number" &&
    Number.isInteger(day) &&
    day >= 1 && day <= 7 &&
    typeof claimed === "boolean"
      ? { streak, day, claimed }
      : undefined;

  return <MissionPanelView
    beta2
    daily={daily}
    dailyError={!!online?.error || (!!online?.data && !daily)}
    error={!!online?.error}
    busy={!!online?.pending}
    missions={(online?.data?.missions ?? []).map(quest => ({
      ...quest,
      available: !online?.error,
    }))}
    claimDaily={() => online?.claimDaily()}
    claimMission={id => online?.claimMission(id)}
  />;
}

function LegacyMissionsPanel({
  accountId, claimingAll = false,
}: MissionPanelProps) {
  const { session, guest } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const [scope, setScope] = useState<"account" | "local">("account");
  const userId = null;
  const { state, error, daily, dailyError } = useMissionData(userId);

  return <MissionPanelView
    beta2={false}
    daily={daily ?? undefined}
    dailyError={dailyError}
    error={error}
    busy={claimingAll}
    missions={getQuests().map(quest => ({
      ...quest,
      progress: state ? Math.min(
        questProgress(state, quest.id), quest.target
      ) : 0,
      claimed: !!state && (
        quest.daily ? state.dailyClaimed : state.achievementClaimed
      ).includes(quest.id),
      available: !!state,
    }))}
    claimDaily={() => {
      try {
        const reward = claimDailyLogin();
        notifyGameSuccess(notificationsScope, "missions",
          `Bonus Jour ${reward.day} réclamé : +${reward.zen.toLocaleString("fr-FR")} Zen & +${reward.xp} XP ★`
        );
      } catch (reason) {
        toast.error(reason instanceof Error
          ? reason.message : "Bonus indisponible.");
      }
    }}
    claimMission={id => {
      try {
        const quest = getQuests().find(item => item.id === id);
        if (!quest) return;

        const reward = claimQuest(userId, quest.id);

        notifyGameSuccess(notificationsScope, "missions",
          `Récompense réclamée ! +${reward} Zen · +${quest.xp} XP`
        );
      } catch (reason) {
        toast.error(reason instanceof Error
          ? reason.message : "Récompense indisponible.");
      }
    }}
  />;
}

function MissionPanelView({
  beta2, daily, dailyError, error, busy,
  missions, claimDaily, claimMission,
}: {
  beta2: boolean;
  daily: { streak: number; day: number; claimed: boolean } | undefined;
  dailyError: boolean;
  error: boolean;
  busy: boolean;
  missions: {
    id: string;
    label: string;
    daily: boolean;
    target: number;
    progress: number;
    reward: number;
    xp: number;
    claimed: boolean;
    available: boolean;
  }[];
  claimDaily: () => void;
  claimMission: (id: string) => void;
}) {
  return <section className="mt-7 space-y-5">
        <section aria-label="Bonus de connexion journalier" className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-950/40 via-violet-950/30 to-background p-4 sm:p-5">
          <h2 className="text-lg font-bold text-amber-200">Bonus de Connexion Journalier · Série : {daily?.streak ?? "…"}/7 jours</h2>
          <p className="mt-1 text-xs text-muted-foreground">{beta2 ? "Une récompense quotidienne sur ton compte." : "Une récompense locale par jour, partagée sur cet appareil."}</p>
          {dailyError && <p role="alert" className="mt-3 text-sm text-destructive">{beta2 ? "Bonus de connexion serveur indisponible." : "Bonus de connexion indisponible. Vérifie le stockage et la date de l’appareil."}</p>}
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {(beta2 ? BETA2_DAILY_LOGIN_REWARDS : DAILY_LOGIN_REWARDS).map((reward, index) => {
              const day = index + 1;
              const claimed = daily && (daily.claimed ? day <= daily.streak : day < daily.day);
              const available = daily && !daily.claimed && day === daily.day;
              return <div key={day} className={`min-w-0 rounded-xl border p-1 text-center sm:p-3 ${available ? "border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.45)]" : claimed ? "border-emerald-400/40 bg-emerald-950/20" : "border-white/10 bg-white/5"}`}>
                <p className="break-words text-[10px] font-bold text-amber-200 sm:text-xs">Jour {day}{day === 7 && " · Coffret Ultime"}</p>
                <p className="mt-2 text-[10px] font-bold sm:text-sm">{reward.zen.toLocaleString("fr-FR")} Zen</p>
                <p className="text-[10px] text-muted-foreground sm:text-xs">+{reward.xp} XP</p>
                <p className="mt-2 flex flex-wrap items-center justify-center gap-0.5 text-[9px] text-muted-foreground sm:gap-1 sm:text-xs">
                  {claimed ? <><Check className="size-3 text-emerald-400" />Réclamé</> : available ? "Disponible" : <><Lock className="size-3" />Verrouillé</>}
                </p>
              </div>;
            })}
          </div>
          <Button className="mt-4" variant="hero"
            disabled={!daily || daily.claimed || (beta2 && busy)}
            onClick={claimDaily}>{daily?.claimed ? "Réclamé aujourd'hui" : "Réclamer le bonus du jour"}</Button>
        </section>
        <div><h2 className="text-xl font-bold">Missions quotidiennes &amp; succès</h2><p className="mt-1 text-sm text-muted-foreground">{beta2 ? "Tes missions, Zen et XP sont synchronisés avec ton compte." : "Zen et XP locaux sur cet appareil. Les tirages invités sont des simulations non sauvegardées. Réinitialisation à minuit (heure locale)."}</p></div>
        
        {error && <p role="alert" className="text-sm text-destructive">Progression ou collection indisponible. Vérifie le stockage et la connexion.</p>}
        {([true, false] as const).map((daily) => <section key={String(daily)} className="space-y-2">
          <h3 className="font-bold text-amber-300">{daily ? "Missions du jour" : "Succès collection"}</h3>
          {missions.filter((quest) => quest.daily === daily).map((quest) => {
            const progress = Math.min(quest.progress, quest.target);
            const claimed = quest.claimed;
            return <div key={quest.id} className="flex items-center justify-between gap-3 rounded-xl border border-violet-400/20 bg-violet-950/20 p-3">
              <div className="min-w-0"><p className="text-sm font-semibold">{quest.label}</p>
                {beta2 ? <>
                  <p className="text-xs text-muted-foreground">{progress} / {quest.target}</p>
                  <p className="mt-1 text-xs font-semibold text-amber-200">
                    {claimed ? "Récompense obtenue" : "Récompense"} : +{quest.reward.toLocaleString("fr-FR")} Zen · +{quest.xp.toLocaleString("fr-FR")} XP
                  </p>
                </> : <p className="text-xs text-muted-foreground">{progress} / {quest.target} · +{quest.reward.toLocaleString("fr-FR")} Zen · +{quest.xp} XP</p>}
              </div>
              <Button size="sm" variant={progress >= quest.target && !claimed ? "hero" : "glass"} disabled={busy || !quest.available || claimed || progress < quest.target}
                onClick={() => claimMission(quest.id)}>{claimed ? "Réclamée" : "Réclamer"}</Button>
            </div>;
          })}
        </section>)}
  </section>;
}
