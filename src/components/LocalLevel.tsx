import { useLevel } from "@/hooks/use-level";
import { XP_PER_LEVEL } from "@/lib/level";
import { useSecretQuests } from "@/hooks/use-secret-quests";
import { SECRET_QUESTS } from "@/lib/quests";
import { MAX_LEVEL, MILESTONES } from "@/lib/economy";
import { getLevelReward } from "@/lib/level-rewards";

const beta2 = import.meta.env.MODE === "beta2";
const formatXP = (value: number) => value.toLocaleString("fr-FR");


export function LocalLevel({ compact = false, horizontal = false }: { compact?: boolean; horizontal?: boolean }) {
  const { xp, error, level, progress, required } = useLevel();
  const secrets = useSecretQuests();
  if (error) return <p role="alert" className="text-xs text-destructive">{beta2 ? "XP serveur indisponible" : "XP locale indisponible"}</p>;
  if (xp === null || level === null || progress === null) return <p className="text-xs text-muted-foreground">Chargement XP…</p>;
  const isMax = level >= MAX_LEVEL;
  const needed = required ?? XP_PER_LEVEL;
  const percent = isMax ? 100 : Math.min(100, progress / needed * 100);
  const currentTitle = [...MILESTONES].reverse()
    .find(([minimum]) => level >= minimum)?.[1] ?? "Aspirant";
  const nextMilestone = MILESTONES.find(([minimum]) => minimum > level);
  const nextReward = isMax ? null : getLevelReward(level + 1);

  if (horizontal) return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <span className="shrink-0 text-[10px] font-bold text-amber-300">
        Niv. {level}
      </span>
      <div
        role="progressbar"
        aria-label="Progression XP locale"
        aria-valuemin={0}
        aria-valuemax={required ?? XP_PER_LEVEL}
        aria-valuenow={progress}
        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full bg-gradient-to-r from-violet-500 via-amber-400 to-yellow-200 shadow-[0_0_8px_#fbbf24]"
          style={{ width: `${Math.min(100, progress / (required ?? XP_PER_LEVEL) * 100)}%` }}
        />
      </div>
      <span className="shrink-0 whitespace-nowrap text-[10px] tabular-nums text-muted-foreground">
        {progress} / {required ?? XP_PER_LEVEL} XP
      </span>
    </div>
  );

  if (!compact) return (
    <div className="w-full space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl border border-amber-400/30 bg-violet-950/60 shadow-[0_0_20px_#a855f720]">
          <span className="text-[9px] font-bold uppercase tracking-widest text-amber-200">Niveau</span>
          <span className="text-2xl font-black text-amber-300">{level}</span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold text-amber-300">{currentTitle}</p>
          <p className="text-xs text-muted-foreground">
            {isMax ? "Niveau maximum atteint" : `Progression vers le niveau ${level + 1}`}
          </p>

          <div className="mt-2 flex justify-between gap-2 text-xs tabular-nums">
            <span>{formatXP(progress)} / {formatXP(needed)} XP</span>
            <span className="text-violet-300">{percent.toFixed(1)} %</span>
          </div>

          <div
            role="progressbar"
            aria-label="Progression XP locale"
            aria-valuemin={0}
            aria-valuemax={needed}
            aria-valuenow={progress}
            className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-300 transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {formatXP(xp)} XP au total · {beta2 ? "progression du compte" : "progression locale sur cet appareil"}
      </p>

      {!isMax && nextReward && (
        <div className="rounded-xl border border-violet-400/20 bg-violet-950/20 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
            Prochaine récompense · Niveau {level + 1}
          </p>
          <p className="mt-2 text-sm font-semibold text-amber-200">
            {nextMilestone?.[0] === level + 1
              ? nextMilestone[2]
              : `${formatXP(nextReward.zen)} Zen · 1 Booster classique`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Encore {formatXP(Math.max(0, needed - progress))} XP
          </p>
        </div>
      )}

      {nextMilestone && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-950/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Prochain palier majeur · Niveau {nextMilestone[0]}
          </p>
          <p className="mt-1 font-bold text-amber-200">{nextMilestone[1]}</p>
          <p className="mt-1 text-sm text-muted-foreground">{nextMilestone[2]}</p>
          <p className="mt-2 text-xs text-violet-300">
            Encore {nextMilestone[0] - level} niveau(x)
          </p>
        </div>
      )}

      {secrets.error && (
        <p role="alert" className="text-xs text-destructive">Titres locaux indisponibles</p>
      )}

      {secrets.state && secrets.state.claimed.some((id) =>
        SECRET_QUESTS.some((quest) => quest.id === id && "title" in quest)
      ) && (
        <p className="text-xs text-amber-200">
          Titres débloqués : {SECRET_QUESTS.filter((quest) =>
            secrets.state?.claimed.includes(quest.id) && "title" in quest
          ).map((quest) => "title" in quest ? quest.title : "").join(" · ")}
        </p>
      )}
    </div>
  );

  return <div className={compact ? "min-w-20" : "w-full"}>
    <p className={compact ? "text-[10px] font-bold text-amber-300" : "font-bold text-amber-300"}>Niveau {level} <span className="font-normal text-muted-foreground">· {progress} / {required ?? XP_PER_LEVEL} XP</span></p>
       <div role="progressbar" aria-label="Progression XP locale" aria-valuemin={0} aria-valuemax={required ?? XP_PER_LEVEL} aria-valuenow={progress} className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
      <div className="h-full bg-gradient-to-r from-violet-500 via-amber-400 to-yellow-200 shadow-[0_0_8px_#fbbf24]" style={{ width: `${Math.min(100, progress / (required ?? XP_PER_LEVEL) * 100)}%` }} />
    </div>
    {!compact && <p className="mt-1 text-xs text-muted-foreground">{xp.toLocaleString("fr-FR")} XP au total · {beta2 ? "progression du compte" : "progression locale sur cet appareil"}</p>}
    {!compact && secrets.error && <p role="alert" className="mt-1 text-xs text-destructive">Titres locaux indisponibles</p>}
    {!compact && secrets.state && secrets.state.claimed.some((id) => SECRET_QUESTS.some((quest) => quest.id === id && "title" in quest)) &&
      <p className="mt-2 text-xs text-amber-200">Titres débloqués : {SECRET_QUESTS.filter((quest) => secrets.state?.claimed.includes(quest.id) && "title" in quest).map((quest) => "title" in quest ? quest.title : "").join(" · ")}</p>}
  </div>;
}
