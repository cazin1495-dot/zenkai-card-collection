import { EXCLUSIVE_BANNERS, isExclusiveBanner } from "@/lib/dai-banners";
import { adventProfileCosmetic } from "@/lib/advent-profile";
import { Crown, Frame, Image, Lock, Sparkles } from "lucide-react";
import {
  PROFILE_COSMETICS,
  ADVENT_EQUIPMENT,
  getProfileCosmetic,
  canEquipCosmetic,
  type CosmeticCategory,
  type EquippedCosmetics,
} from "@/lib/profile-cosmetics";

const CATEGORIES = [
  { id: "frame", label: "Cadre de progression", icon: Frame },
  { id: "aura", label: "Aura de progression", icon: Sparkles },
  { id: "crown", label: "Couronne de progression", icon: Crown },
  { id: "banner", label: "Bannière de progression", icon: Image },
] as const;

type Props = {
  unlocked: readonly string[];
  includeAdvent?: boolean;
  equipped: EquippedCosmetics;
  onChange: (value: EquippedCosmetics) => void;
};

export function ProfileCosmeticSelector({
  unlocked,
  includeAdvent = false,
  equipped,
  onChange,
}: Props) {
  const itemsAll = includeAdvent ? [...PROFILE_COSMETICS, ...ADVENT_EQUIPMENT, ...EXCLUSIVE_BANNERS.filter(item => unlocked.includes(item.id))] : PROFILE_COSMETICS;
  const unlockedCount = itemsAll.filter(
    item => unlocked.includes(item.id)
  ).length;

  function equip(category: CosmeticCategory, id: string) {
    const next = { ...equipped };

    if (!id) {
      delete next[category];
    } else {
      const cosmetic = getProfileCosmetic(id);
      if (!includeAdvent && (adventProfileCosmetic(category, id) || isExclusiveBanner(id))) return;

      if (!cosmetic || !canEquipCosmetic(id, category, unlocked)) {
        return;
      }

      next[category] = cosmetic.id;
    }

    onChange(next);
  }

  return (
    <section
      aria-label="Cosmétiques de progression"
      className="space-y-4 rounded-2xl border border-violet-400/30 bg-violet-950/20 p-4"
    >
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold text-violet-200">
          <Sparkles className="size-5" />
          Cosmétiques de progression
        </h3>

        <p className="mt-1 text-xs text-muted-foreground">
          {unlockedCount} / {itemsAll.length} récompenses débloquées
        </p>

        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-400"
            style={{
              width: `${unlockedCount / itemsAll.length * 100}%`,
            }}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {CATEGORIES.map(category => {
          const Icon = category.icon;
          const items = itemsAll.filter(
            item => item.category === category.id
          );

          const current = equipped[category.id];

          return (
            <div
              key={category.id}
              className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3"
            >
              <label className="block space-y-2">
                <span className="flex items-center gap-2 text-sm font-bold">
                  <Icon className="size-4 text-violet-300" />
                  {category.label}
                </span>

                <select
                  aria-label={category.label}
                  className="min-h-11 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={current ?? ""}
                  onChange={event => equip(
                    category.id,
                    event.target.value
                  )}
                >
                  <option value="">Aucun équipement</option>

                  {items.map(item => (
                    <option
                      key={item.id}
                      value={item.id}
                      disabled={!unlocked.includes(item.id)}
                    >
                      {item.name}
                      {!unlocked.includes(item.id)
                        ? adventProfileCosmetic(item.category, item.id)
                          ? ` · Cadeau du ${adventProfileCosmetic(item.category, item.id)?.day} décembre`
                          : ` · Niveau ${item.level} requis`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>

              {items.map(item => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 text-xs"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />

                  <span className="flex-1">
                    {item.name}
                  </span>

                  {unlocked.includes(item.id) ? (
                    <span className="text-emerald-400">
                      {current === item.id ? "Équipé" : "Débloqué"}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Lock className="size-3" />
                      {adventProfileCosmetic(item.category, item.id)
                        ? `${adventProfileCosmetic(item.category, item.id)?.day} déc.`
                        : `Niv. ${item.level}`}
                    </span>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Les équipements sont gratuits. Enregistre ton profil pour conserver tes choix.
      </p>
    </section>
  );
}
