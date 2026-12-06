import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Card } from "@/lib/cards";
import {
  PROFILE_FRAMES,
  profileCards,
  unlockedProfileFrames,
  type ProfileCopy,
} from "@/lib/player-profile";
import {
  PROFILE_COSMETICS,
  type CosmeticCategory,
} from "@/lib/profile-cosmetics";
import {
  BANNER_PALETTE,
  DEFAULT_CUSTOM_BANNER,
  customBannerGradient,
  type CustomBanner,
} from "@/lib/profile-banner";
import {
  saveBeta2Profile,
  profileSettingsKey,
  type ProfileSettings,
} from "@/lib/profile-settings.beta2";

const fieldClass =
  "w-full rounded-lg border border-border bg-background p-2 text-sm";

const categories = [
  ["frame", "Cadre spécial"],
  ["aura", "Aura"],
  ["crown", "Couronne"],
  ["banner", "Bannière spéciale"],
] as const satisfies readonly [CosmeticCategory, string][];

export function Beta2ProfileEditor({
  userId, initial, cards, copies, level,
}: {
  userId: string;
  initial: ProfileSettings;
  cards: readonly Card[];
  copies: readonly ProfileCopy[];
  level: number;
}) {
  const qc = useQueryClient();
  const lock = useRef(false);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);

  const owned = useMemo(
    () => profileCards(cards, copies),
    [cards, copies]
  );

  const ownedIds = useMemo(
    () => new Set(copies.map(copy => copy.card_id)),
    [copies]
  );

  const avatars = useMemo(() =>
    cards.filter(card =>
      card.rarity === "legendaire" ||
      ownedIds.has(card.id)
    ).sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [cards, ownedIds]
  );

  const frames = unlockedProfileFrames(level, owned, copies);

  const capacity = 8 +
    Number(level >= 45) +
    Number(level >= 90) +
    Number(level >= 210) +
    Number(level >= 315);

  const slots = Array.from(
    { length: capacity },
    (_, index) => draft.showcaseCardIds[index] ?? null
  );

  const avatar = avatars.find(
    card => card.id === draft.avatarCardId
  );

  function update<K extends keyof ProfileSettings>(
    key: K,
    value: ProfileSettings[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [key]: value,
    }));
  }

  async function save() {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      const result = await saveBeta2Profile(userId, {
        ...draft,
        showcaseCardIds: slots,
      });

      qc.setQueryData(profileSettingsKey(userId), result);
      setDraft(result);

      toast.success("Profil enregistré sur ton compte.");
    } catch {
      toast.error(
        "Enregistrement refusé ou non confirmé. Vérifie tes choix."
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="space-y-5"
      onSubmit={event => {
        event.preventDefault();
        void save();
      }}>

      <fieldset disabled={busy}
        className="min-w-0 space-y-5">

        <h3 className="text-xl font-black text-amber-300">
          Personnaliser mon profil
        </h3>

        <div
          className="flex items-center gap-4 rounded-2xl border border-primary/30 bg-slate-900 p-5"
          style={draft.customBanner && level >= 105
            ? { background: customBannerGradient(draft.customBanner) }
            : undefined}
        >
          {avatar?.image_url ? (
            <img src={avatar.image_url}
              alt={avatar.name}
              className="size-20 rounded-full border-2 border-amber-300 object-cover" />
          ) : (
            <div className="grid size-20 place-items-center rounded-full border border-amber-400 bg-slate-950 text-3xl font-black">
              Z
            </div>
          )}

          <div className="min-w-0">
            <p className="font-bold">Aperçu du profil</p>
            <p className="break-words text-sm">
              {draft.bio || "Ta biographie"}
            </p>
          </div>
        </div>

        <label className="block space-y-2">
          <span className="font-semibold">Biographie</span>
          <textarea
            className={fieldClass}
            maxLength={160}
            rows={3}
            value={draft.bio}
            onChange={event => update("bio", event.target.value)}
          />
          <span className="text-xs text-muted-foreground">
            {draft.bio.length}/160 caractères
          </span>
        </label>

        <label className="block space-y-2">
          <span className="font-semibold">Avatar</span>

          <select className={fieldClass}
            value={draft.avatarCardId ?? ""}
            onChange={event => update(
              "avatarCardId", event.target.value || null
            )}>
            <option value="">Avatar automatique</option>

            {draft.avatarCardId && !avatar &&
              <option value={draft.avatarCardId}>
                Avatar indisponible — à remplacer
              </option>}

            {avatars.map(card =>
              <option key={card.id} value={card.id}>
                {card.name}
                {card.series ? ` · ${card.series}` : ""}
              </option>
            )}
          </select>
        </label>

        <label className="block space-y-2">
          <span className="font-semibold">Cadre d'avatar</span>

          <select className={fieldClass}
            value={draft.avatarFrame}
            onChange={event => update(
              "avatarFrame",
              event.target.value as ProfileSettings["avatarFrame"]
            )}>

            {PROFILE_FRAMES.map(frame =>
              <option key={frame.id}
                value={frame.id}
                disabled={!frames.has(frame.id)}>
                {frame.name}
                {!frames.has(frame.id) ? ` — ${frame.requirement}` : ""}
              </option>
            )}
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map(([category, label]) => (
            <label key={category} className="block space-y-2">
              <span className="font-semibold">{label}</span>

              <select className={fieldClass}
                value={draft.equippedCosmetics[category] ?? ""}
                onChange={event => {
                  const next = { ...draft.equippedCosmetics };

                  if (event.target.value) {
                    next[category] = event.target.value;
                  } else {
                    delete next[category];
                  }

                  update("equippedCosmetics", next);
                }}>

                <option value="">Aucun</option>

                {PROFILE_COSMETICS
                  .filter(item => item.category === category)
                  .map(item =>
                    <option key={item.id}
                      value={item.id}
                      disabled={level < item.level}>
                      {item.name} · Niveau {item.level}
                    </option>
                  )}
              </select>
            </label>
          ))}
        </div>

        <section className="space-y-3 rounded-xl border border-primary/25 p-4">
          <h4 className="font-bold">Bannière personnalisable</h4>

          {level < 105 ? (
            <p className="text-sm text-muted-foreground">
              Disponible au niveau 105.
            </p>
          ) : (
            <>
              <label className="flex items-center gap-2">
                <input type="checkbox"
                  checked={draft.customBanner !== null}
                  onChange={event => update(
                    "customBanner",
                    event.target.checked
                      ? { ...DEFAULT_CUSTOM_BANNER }
                      : null
                  )}
                />
                Activer la bannière personnalisée
              </label>

              {draft.customBanner && (
                <div className="grid grid-cols-2 gap-3">
                  {(["primary", "secondary"] as const).map(key => (
                    <label key={key} className="space-y-2">
                      <span>
                        {key === "primary"
                          ? "Couleur principale"
                          : "Couleur secondaire"}
                      </span>
                      <select className={fieldClass}
                        value={draft.customBanner?.[key]}
                        onChange={event => {
                          if (!draft.customBanner) return;

                          update("customBanner", {
                            ...draft.customBanner,
                            [key]: event.target.value,
                          } as CustomBanner);
                        }}>
                        {BANNER_PALETTE.map(color =>
                          <option key={color} value={color}>
                            {color}
                          </option>
                        )}
                      </select>
                    </label>
                  ))}

                  <label className="space-y-2">
                    <span>Orientation</span>
                    <select className={fieldClass}
                      value={draft.customBanner.angle}
                      onChange={event => {
                        if (!draft.customBanner) return;

                        update("customBanner", {
                          ...draft.customBanner,
                          angle: Number(event.target.value) as CustomBanner["angle"],
                        });
                      }}>
                      {[90, 135, 180].map(angle =>
                        <option key={angle} value={angle}>
                          {angle}°
                        </option>
                      )}
                    </select>
                  </label>

                  <label className="space-y-2">
                    <span>Motif</span>
                    <select className={fieldClass}
                      value={draft.customBanner.pattern}
                      onChange={event => {
                        if (!draft.customBanner) return;

                        update("customBanner", {
                          ...draft.customBanner,
                          pattern: event.target.value as CustomBanner["pattern"],
                        });
                      }}>
                      <option value="none">Aucun</option>
                      <option value="stars">Étoiles</option>
                      <option value="energy">Énergie</option>
                      <option value="geometry">Géométrie</option>
                    </select>
                  </label>
                </div>
              )}
            </>
          )}
        </section>

        <section className="space-y-3">
          <h4 className="font-bold text-amber-300">
            Vitrine · {capacity} emplacements
          </h4>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {slots.map((id, index) => {
              const item = owned.find(
                entry => entry.card.id === id
              );

              return (
                <div key={index}
                  className="space-y-2 rounded-xl border border-primary/20 p-2">

                  {item?.card.image_url ? (
                    <img src={item.card.image_url}
                      alt={item.card.name}
                      className="aspect-[2/3] w-full rounded-lg object-cover" />
                  ) : (
                    <div className="grid aspect-[2/3] place-items-center rounded-lg border border-dashed text-muted-foreground">
                      {index + 1}
                    </div>
                  )}

                  <select className={fieldClass}
                    aria-label={`Emplacement ${index + 1}`}
                    value={id ?? ""}
                    onChange={event => {
                      const next = [...slots];
                      next[index] = event.target.value || null;
                      update("showcaseCardIds", next);
                    }}>

                    <option value="">Vide</option>

                    {id && !item &&
                      <option value={id}>Carte non possédée</option>}

                    {owned.map(entry =>
                      <option key={entry.card.id}
                        value={entry.card.id}>
                        {entry.card.name}
                      </option>
                    )}
                  </select>
                </div>
              );
            })}
          </div>
        </section>

        <Button type="submit"
          variant="hero"
          className="w-full"
          disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer mon profil"}
        </Button>

      </fieldset>
    </form>
  );
}
