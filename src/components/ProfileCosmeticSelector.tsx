import { EXCLUSIVE_BANNERS, isExclusiveBanner } from "@/lib/dai-banners";
import { adventProfileCosmetic } from "@/lib/advent-profile";
import { Crown, Frame, Image, Lock, Sparkles } from "lucide-react";
import {
  PROFILE_COSMETICS,
  ADVENT_EQUIPMENT,
  FREE_CHARACTER_AURA_EQUIPMENT,
  getProfileCosmetic,
  canEquipCosmetic,
  type CosmeticCategory,
  type EquippedCosmetics,
} from "@/lib/profile-cosmetics";

const CATEGORIES = [
  { id: "frame", label: "Cadre d'avatar", icon: Frame },
  { id: "banner", label: "Bannière", icon: Image },
  { id: "aura", label: "Aura", icon: Sparkles },
  { id: "crown", label: "Couronne", icon: Crown },
] as const;

type ClassicCategory = "frame" | "banner";
type Choice = { id: string; name: string; unlocked: boolean; requirement: string };
type ClassicChoices = Record<ClassicCategory, { value: string; options: readonly Choice[] }>;

type Props = {
  unlocked: readonly string[];
  includeAdvent?: boolean;
  equipped: EquippedCosmetics;
  onChange: (value: EquippedCosmetics) => void;
  classicChoices?: ClassicChoices;
  onClassicChange?: (category: ClassicCategory, id: string, value: EquippedCosmetics) => void;
};

export function ProfileCosmeticSelector({
  unlocked,
  includeAdvent = false,
  equipped,
  onChange,
  classicChoices,
  onClassicChange,
}: Props) {
  const itemsAll = includeAdvent
    ? [...PROFILE_COSMETICS, ...ADVENT_EQUIPMENT, ...EXCLUSIVE_BANNERS.filter(item => unlocked.includes(item.id))]
    : PROFILE_COSMETICS;

  function equip(category: CosmeticCategory, id: string) {
    const next = { ...equipped };
    if (id.startsWith("classic:")) {
      if ((category !== "frame" && category !== "banner") || !classicChoices || !onClassicChange) return;
      const selected = classicChoices[category].options.find(item => `classic:${item.id}` === id && item.unlocked);
      if (!selected) return;
      delete next[category];
      onClassicChange(category, selected.id, next);
      return;
    }
    if (!id) {
      if (classicChoices && (category === "frame" || category === "banner")) return;
      delete next[category];
    } else {
      if (!includeAdvent && (adventProfileCosmetic(category, id) || isExclusiveBanner(id))) return;
      const cosmetic = getProfileCosmetic(id);
      if (!cosmetic || !canEquipCosmetic(id, category, unlocked)) return;
      next[category] = cosmetic.id;
    }
    onChange(next);
  }

  const groups = CATEGORIES.map(category => {
    const classic = category.id === "frame" || category.id === "banner" ? classicChoices?.[category.id] : undefined;
    const special = itemsAll.filter(item => item.category === category.id).map(item => ({
      id: item.id,
      name: item.name,
      unlocked: unlocked.includes(item.id),
      requirement: adventProfileCosmetic(item.category, item.id)
        ? `Cadeau du ${adventProfileCosmetic(item.category, item.id)?.day} décembre`
        : `Niveau ${item.level} requis`,
    }));
    const base = (classic?.options ?? []).map(item => ({ ...item, id: `classic:${item.id}` }));
    const free = FREE_CHARACTER_AURA_EQUIPMENT.filter(item => item.category === category.id);
    const current = equipped[category.id];
    const selected = (special.some(item => item.id === current && item.unlocked) || free.some(item => item.id === current))
      ? current ?? ""
      : classic ? `classic:${classic.value}` : "";
    return { ...category, classic, base, special, free, selected, locked: [...base, ...special].filter(item => !item.unlocked) };
  });
  const lockedCount = groups.reduce((count, group) => count + group.locked.length, 0);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {groups.map(group => {
          const Icon = group.icon;
          return (
            <label key={group.id} className="block min-w-0 space-y-2">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Icon aria-hidden className="size-4 text-violet-300" />
                {group.label}
              </span>
              <select
                aria-label={group.label}
                className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={group.selected}
                onChange={event => equip(group.id, event.target.value)}
              >
                {!group.classic && <option value="">Aucun équipement</option>}
                {group.base.length > 0 && (
                  <optgroup label="Classiques">
                    {group.base.map(item => <option key={item.id} value={item.id} disabled={!item.unlocked}>{item.name}{!item.unlocked ? ` · ${item.requirement}` : ""}</option>)}
                  </optgroup>
                )}
                {group.free.length > 0 && (
                  <optgroup label="Auras personnages · Gratuites">
                    {group.free.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </optgroup>
                )}
                {group.special.length > 0 && (
                  <optgroup label="Progression et récompenses">
                    {group.special.map(item => <option key={item.id} value={item.id} disabled={!item.unlocked}>{item.name}{!item.unlocked ? ` · ${item.requirement}` : ""}</option>)}
                  </optgroup>
                )}
              </select>
            </label>
          );
        })}
      </div>
      {lockedCount > 0 && (
        <details className="rounded-lg border border-white/10 bg-white/5 p-3">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
            Voir les récompenses verrouillées ({lockedCount})
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {groups.filter(group => group.locked.length > 0).map(group => (
              <div key={group.id} className="space-y-2">
                <p className="text-xs font-semibold text-violet-200">{group.label}</p>
                {group.locked.map(item => (
                  <div key={item.id} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Lock aria-hidden className="mt-0.5 size-3 shrink-0" />
                    <span className="min-w-0 flex-1">{item.name}</span>
                    <span className="text-right">{item.requirement}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
      <p className="text-xs text-muted-foreground">Enregistre ton profil pour conserver tes choix.</p>
    </div>
  );
}
