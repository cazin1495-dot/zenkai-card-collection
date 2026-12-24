import type { SealOpeningSummary } from "@/lib/opening.beta2";
import { RARITY, type BaseRarity } from "@/lib/cards";
import { cardDiscoveryXp, type OpeningXpBreakdown } from "@/lib/xp-rewards";
import { ArrowUpCircle, Coins, Package, Sparkles } from "lucide-react";
import { MILESTONES } from "@/lib/economy";
import { levelProgress } from "@/lib/level";
import type { GuestState } from "@/lib/guest-collection";
import type { RewardBooster } from "@/lib/level-rewards";

export type OpeningXpResult = {
  before: GuestState;
  after: GuestState;
  zenCost: number;
  consumedReward?: RewardBooster;
  opened: number;
  breakdown?: OpeningXpBreakdown;
};

const BOOSTER_LABELS: Record<RewardBooster, string> = {
  classique: "Booster classique",
  rare: "Booster Rare",
  epique: "Booster Épique",
  legendaire: "Booster Légendaire",
  sceau_mythique: "Sceau Mythique",
  sceau_transcendance: "Sceau Transcendance",
  sceau_duo: "Sceau Duo",
  sceau_secret: "Sceau Secret",
  divin_1: "Booster Divin I",
  divin_2: "Booster Divin II",
  divin_3: "Booster Divin III",
  divin_ultime: "Booster Divin Ultime",
};

const format = (value: number) => value.toLocaleString("fr-FR");

export function OpeningXpSummary({
  result,
}: {
  result: OpeningXpResult;
}) {
  const { before, after, zenCost, consumedReward, opened } = result;

  const gainedXp = after.xp - before.xp;

  const breakdown = result.breakdown;

  const discoveries = (Object.entries(
    breakdown?.discoveries ?? {}
  ) as [BaseRarity, number][])
    .filter(([, count]) => count > 0);

  const discoveryCount = discoveries.reduce(
    (total, [, count]) => total + count, 0
  );

  const otherXp = breakdown
    ? gainedXp - breakdown.boosterXp - breakdown.discoveryXp
    : 0;

  const from = levelProgress(before.xp).level;
  const to = levelProgress(after.xp).level;
  const gainedZen = after.zen - before.zen + zenCost;

  const title = [...MILESTONES].reverse()
    .find(([minimum]) => to >= minimum)?.[1] ?? "Aspirant";

  const boosters = (Object.keys(BOOSTER_LABELS) as RewardBooster[])
    .map((id) => ({
      id,
      count:
        (after.levelRewards?.boosters[id] ?? 0) -
        (before.levelRewards?.boosters[id] ?? 0) +
        (consumedReward === id ? opened : 0),
    }))
    .filter((item) => item.count > 0);

  const cosmetics = (after.levelRewards?.cosmetics ?? [])
    .filter((id) => !before.levelRewards?.cosmetics.includes(id));

  const slots =
    (after.levelRewards?.showcaseSlots ?? 0) -
    (before.levelRewards?.showcaseSlots ?? 0);

  return (
    <section
      aria-label="Bilan XP de l'ouverture"
      className="mx-auto mt-5 w-full max-w-xl rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-950/60 to-amber-950/10 p-5"
    >
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
          {consumedReward === "sceau_transcendance"
            ? "Bilan du Sceau Transcendance"
            : consumedReward === "sceau_mythique"
            ? "Bilan du Sceau Mythique"
            : consumedReward === "sceau_duo"
            ? "Bilan du Sceau Duo"
            : consumedReward === "sceau_secret"
            ? "Bilan du Sceau Secret"
            : "Bilan de l'ouverture"}
        </p>

        <p className="mt-2 text-3xl font-black text-violet-300">
          +{format(gainedXp)} XP
        </p>

        <p className="mt-1 text-xs text-muted-foreground">
          Expérience sauvegardée
        </p>
      </div>

      {breakdown && (
        <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
          <p className="text-center text-xs text-muted-foreground">
            {discoveryCount} nouvelle(s) carte(s) découverte(s)
          </p>

          <div className="flex justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {consumedReward === "sceau_transcendance"
                ? "Activation du Sceau Transcendance"
                : consumedReward === "sceau_mythique"
                ? "Activation du Sceau Mythique"
                : consumedReward === "sceau_duo"
                ? "Activation du Sceau Duo"
                : consumedReward === "sceau_secret"
                ? "Activation du Sceau Secret"
                : `Ouverture de ${opened} booster(s)`}
            </span>
            <span className="font-bold tabular-nums">
              +{format(breakdown.boosterXp)} XP
            </span>
          </div>

          {discoveries.map(([rarity, count]) => (
            <div key={rarity} className="flex justify-between gap-3 text-sm">
              <span className={RARITY[rarity].text}>
                {count} × {RARITY[rarity].label}
              </span>
              <span className="font-bold tabular-nums">
                +{format(count * cardDiscoveryXp(rarity))} XP
              </span>
            </div>
          ))}

          {otherXp > 0 && (
            <div className="flex justify-between gap-3 text-sm text-amber-200">
              <span>Autres bonus XP</span>
              <span>+{format(otherXp)} XP</span>
            </div>
          )}
        </div>
      )}

      {to > from && (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95">
          <div className="flex items-center gap-3">
            <ArrowUpCircle className="size-10 shrink-0 text-amber-300" />

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Niveau supérieur !
              </p>

              <p className="text-xl font-black text-amber-200">
                Niveau {from} → {to}
              </p>

              <p className="text-sm text-violet-300">
                {title}
              </p>
            </div>
          </div>
        </div>
      )}

      {(gainedZen > 0 || boosters.length > 0 ||
        cosmetics.length > 0 || slots > 0) && (
        <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Récompenses obtenues
          </p>

          {gainedZen > 0 && (
            <p className="flex items-center gap-2 text-sm text-amber-200">
              <Coins className="size-4" />
              +{format(gainedZen)} Zen
            </p>
          )}

          {boosters.map(({ id, count }) => (
            <p key={id} className="flex items-center gap-2 text-sm text-violet-200">
              <Package className="size-4" />
              +{count} × {BOOSTER_LABELS[id]}
            </p>
          ))}

          {cosmetics.map((id) => (
            <p key={id} className="flex items-center gap-2 text-sm text-amber-200">
              <Sparkles className="size-4" />
              {id.replace(/_/g, " ")}
            </p>
          ))}

          {slots > 0 && (
            <p className="text-sm text-violet-200">
              +{slots} emplacement(s) Vitrine
            </p>
          )}
        </div>
      )}
    </section>
  );
}


export function SealXpSummary({
  result,
}: {
  result: SealOpeningSummary;
}) {
  const discoveries = Object.entries(
    result.discoveries
  ) as [BaseRarity, number][];

  const total = discoveries.reduce(
    (sum, [, count]) => sum + count,
    0
  );

  return (
    <section
      aria-label="Bilan XP du sceau"
      className="mx-auto mt-5 w-full max-w-xl rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-950/60 to-amber-950/10 p-5"
    >
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
          Bilan du {BOOSTER_LABELS[result.reward]}
        </p>

        <p className="mt-2 text-3xl font-black text-violet-300">
          +{format(result.discoveryXp)} XP
        </p>

        <p className="mt-1 text-xs text-muted-foreground">
          Expérience sauvegardée sur ton compte
        </p>

        <p className="mt-3 text-sm text-amber-200">
          {result.cardCount} carte(s) obtenue(s) · 0 Zen
        </p>
      </div>

      <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
        <p className="text-center text-xs text-muted-foreground">
          {total} nouvelle(s) carte(s) découverte(s)
        </p>

        {discoveries.map(([rarity, count]) => (
          <div
            key={rarity}
            className="flex justify-between gap-3 text-sm"
          >
            <span className={RARITY[rarity].text}>
              {count} × {RARITY[rarity].label}
            </span>

            <span className="font-bold tabular-nums">
              +{format(count * cardDiscoveryXp(rarity))} XP
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
