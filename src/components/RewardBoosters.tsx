import { useEffect, useState } from "react";
import { Gift, Package, Gem, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getGuestState } from "@/lib/guest-collection";
import type { RewardBooster } from "@/lib/level-rewards";
import { DIVINE_TRANSCEND_RATES } from "@/lib/divine-boosters";
import { DROP_RATES } from "@/lib/cards";
import { NOTIFICATION_NAVIGATION_EVENT } from "@/lib/notifications";

const REWARDS = [
  { id: "classique", label: "Booster classique", rate: DROP_RATES.transcendance, color: "text-slate-300" },
  { id: "rare", label: "Booster Rare", rate: DROP_RATES.transcendance, color: "text-blue-400", guarantee: "Rare ou supérieure garantie" },
  { id: "epique", label: "Booster Épique", rate: DROP_RATES.transcendance, color: "text-purple-400", guarantee: "Épique ou supérieure garantie" },
  { id: "legendaire", label: "Booster Légendaire", rate: DROP_RATES.transcendance, color: "text-amber-400", guarantee: "Légendaire ou supérieure garantie" },
  { id: "sceau_mythique", label: "Sceau Mythique", rate: 0, color: "text-violet-400", guarantee: "1 carte Mythique garantie" },
  { id: "sceau_transcendance", label: "Sceau Transcendance", rate: 0, color: "text-amber-300", guarantee: "1 carte Transcendance garantie" },
  { id: "sceau_duo", label: "Sceau Duo", rate: 0, color: "text-amber-300", guarantee: "1 carte Duo garantie" },
  { id: "sceau_secret", label: "Sceau Secret", rate: 0, color: "text-rose-300", guarantee: "1 carte Secrète non possédée garantie" },
  { id: "divin_1", label: "Booster Divin I", rate: DIVINE_TRANSCEND_RATES.divin_1, color: "text-amber-400", guarantee: "Mythique garantie (sauf 5 Transcendances)" },
  { id: "divin_2", label: "Booster Divin II", rate: DIVINE_TRANSCEND_RATES.divin_2, color: "text-sky-400", guarantee: "Mythique garantie (sauf 5 Transcendances)" },
  { id: "divin_3", label: "Booster Divin III", rate: DIVINE_TRANSCEND_RATES.divin_3, color: "text-violet-400", guarantee: "Mythique garantie (sauf 5 Transcendances)" },
  { id: "divin_ultime", label: "Booster Divin Ultime", rate: DIVINE_TRANSCEND_RATES.divin_ultime, color: "text-fuchsia-400", guarantee: "Mythique garantie (sauf 5 Transcendances)" },
] as const;

type Props = {
  disabled?: boolean;
  serverInventory?: Record<string, number> | undefined;
  serverError?: boolean | undefined;
  onOpen: (booster: RewardBooster, count: 1 | 5 | 10) => void;
};

export function RewardBoosters({
  disabled, onOpen, serverInventory, serverError
}: Props) {
  const beta2 = import.meta.env.MODE === "beta2";
  const [localInventory, setInventory] = useState<Partial<Record<RewardBooster, number>>>({});
  const [localError, setError] = useState(false);
  const [rewardRequested, setRewardRequested] = useState(false);

  useEffect(() => {
    const syncHash = () => setRewardRequested(window.location.hash === "#recompenses");
    const onNotification = (event: Event) => {
      if ((event as CustomEvent<unknown>).detail !== "/#recompenses") return;
      setRewardRequested(true);
      document.getElementById("recompenses")?.scrollIntoView?.({ block: "start" });
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    window.addEventListener(NOTIFICATION_NAVIGATION_EVENT, onNotification);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
      window.removeEventListener(NOTIFICATION_NAVIGATION_EVENT, onNotification);
    };
  }, []);

  const inventory = beta2
    ? serverInventory ?? {}
    : localInventory;

  const error = beta2
    ? !!serverError
    : localError;

  useEffect(() => {
    if (beta2) return;
    function refresh() {
      try {
        setInventory(getGuestState().levelRewards?.boosters ?? {});
        setError(false);
      } catch {
        setError(true);
      }
    }

    refresh();

    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const available = REWARDS.filter(
    (reward) =>
      (beta2 || (reward.id !== "sceau_transcendance" && reward.id !== "sceau_duo" && reward.id !== "sceau_secret")) &&
      (inventory[reward.id] ?? 0) > 0
  );

  useEffect(() => {
    if (rewardRequested) document.getElementById("recompenses")?.scrollIntoView?.({ block: "start" });
  }, [rewardRequested, available.length, error]);

  if (error) {
    return <p id="recompenses" role="alert" className="scroll-mt-24 mt-4 text-sm text-destructive">
      Inventaire des récompenses indisponible.
    </p>;
  }

  if (!available.length) {
    if (!rewardRequested) return null;
    return (
      <section id="recompenses" className="mt-8 scroll-mt-24 rounded-2xl border border-amber-400/25 bg-surface p-4">
        <h2 className="text-xl font-black text-amber-300">Boosters de récompense</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {beta2 && serverInventory === undefined ? "Chargement des récompenses…" : "Aucun booster de récompense disponible actuellement."}
        </p>
      </section>
    );
  }

  return (
    <section id="recompenses" aria-label="Boosters de récompense" className="mt-8 scroll-mt-24 rounded-2xl border border-amber-400/25 bg-surface p-4">
      <h2 className="flex items-center gap-2 text-xl font-black text-amber-300">
        <Gift className="size-5" />
        Boosters de récompense
      </h2>

      <p className="mt-1 text-xs text-muted-foreground">
        Boosters gagnés grâce à ta progression ou offerts lors d’événements.
        Aucun Zen ni booster gratuit consommé.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {available.map((reward) => (
          <div key={reward.id} className={reward.id === "sceau_secret"
            ? "rounded-xl border border-rose-500/60 bg-gradient-to-br from-rose-950/60 via-black/60 to-amber-950/30 p-3 shadow-[0_0_24px_-10px_rgba(225,29,72,0.65)]"
            : "rounded-xl border border-white/10 bg-white/5 p-3"}>
            <div className="flex items-center gap-3">
              {reward.id === "sceau_secret" ? (
                <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-amber-300/40 shadow-[0_0_14px_-3px_rgba(225,29,72,0.65)]">
                  <img src="/seals/secret.webp" alt="Relique du Sceau Secret" loading="lazy" decoding="async" className="h-full w-full object-contain" />
                </div>
              ) : reward.id === "sceau_transcendance" ? (
                <Sparkles className="size-7 shrink-0 text-amber-300" />
              ) : reward.id === "sceau_duo" ? (
                <Users className={`size-7 shrink-0 ${reward.color}`} />
              ) : reward.id === "sceau_mythique" ? (
                <Gem className={`size-7 shrink-0 ${reward.color}`} />
              ) : (
                <Package className={`size-7 shrink-0 ${reward.color}`} />
              )}
              <div className="min-w-0 flex-1">
                <h3 className={`text-sm font-bold ${reward.color}`}>
                  {reward.label}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {reward.id === "sceau_mythique" ||
                    reward.id === "sceau_transcendance" ||
                    (reward.id === "sceau_duo" || reward.id === "sceau_secret")
                    ? "Récompense exclusive"
                    : `${reward.rate.toFixed(2).replace(".", ",")} % Transcendance par carte`}
                </p>
                {"guarantee" in reward && (
                  <p className={`mt-1 text-xs font-semibold ${reward.color}`}>
                    {reward.guarantee}
                  </p>
                )}
              </div>
              <strong>×{inventory[reward.id]}</strong>
            </div>

            {beta2 && (
              reward.id === "sceau_mythique" ||
              reward.id === "sceau_transcendance" ||
              reward.id === "sceau_duo" ||
              reward.id === "sceau_secret"
            ) && (
              <div className="mt-3 space-y-1 rounded-lg border border-white/10 bg-black/20 p-2 text-xs">
                <p className="font-semibold">
                  5 cartes garanties · 0 Zen
                </p>
                <p className="text-muted-foreground">
                  Commune · Peu commune · Rare · Épique
                </p>
                <p className={`font-bold ${reward.color}`}>
                  + 1 {reward.id === "sceau_mythique"
                    ? "Mythique"
                    : reward.id === "sceau_duo"
                      ? "Duo"
                      : reward.id === "sceau_secret"
                        ? "Secrète"
                        : "Transcendance"} garantie
                </p>
              </div>
            )}

            {reward.id === "sceau_secret" && <p className="mt-2 text-xs text-muted-foreground">Si tu possèdes toutes les Secrètes actives, ton sceau est conservé.</p>}
            {reward.id === "sceau_mythique" ||
              reward.id === "sceau_transcendance" ||
              reward.id === "sceau_duo" ||
              reward.id === "sceau_secret" ? (
              <Button
                variant="hero"
                className="mt-3 min-h-11 w-full"
                disabled={disabled}
                onClick={() => onOpen(reward.id, 1)}
              >
                Activer le {reward.label}
              </Button>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {([1, 5, 10] as const).map(count => (
                  <Button
                    key={count}
                    type="button"
                    variant="hero"
                    className="h-auto min-h-11 min-w-0 whitespace-normal px-1 text-xs sm:text-sm"
                    disabled={
                      disabled ||
                      (inventory[reward.id] ?? 0) < count
                    }
                    aria-label={`Ouvrir ×${count} ${reward.label}`}
                    title={
                      (inventory[reward.id] ?? 0) < count
                        ? "Stock insuffisant"
                        : `${count * 5} cartes · 0 Zen`
                    }
                    onClick={() => onOpen(reward.id, count)}
                  >
                    Ouvrir ×{count}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
