import { Beta2ProfileEditor } from "@/components/Beta2ProfileEditor";
import { profileSettingsQuery } from "@/lib/profile-settings.beta2";
import { renaissanceProfileLevelQuery, resolveRenaissanceAppearanceLevel } from "@/lib/renaissance-profile-level.beta2";
import { Wishlist } from "@/components/Wishlist";
import { Beta2AccountSettings } from "@/components/Beta2AccountSettings";
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cardsQuery, collectionQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import {
  playerUsernameQuery,
  playerUsernameKey,
  claimPlayerUsername,
  profileCards,
  profilePortrait,
} from "@/lib/player-profile";

export default function Beta2PlayerProfileContent({
  onSaved,
}: {
  onSaved: () => void;
}) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const client = useQueryClient();
  const lock = useRef(false);

  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);

  const game = useQuery({
    ...gameQuery(userId),
    enabled: !!userId,
  });

  const appearance = useQuery({
    ...renaissanceProfileLevelQuery(userId),
    enabled: !!userId && !!game.data && !game.isError,
  });
  const appearanceLevel = appearance.isError ? null : resolveRenaissanceAppearanceLevel(game.data?.level ?? null, appearance.data);

  const pseudo = useQuery({
    ...playerUsernameQuery(userId),
    enabled: !!userId,
  });

  const cards = useQuery(cardsQuery);

  const collection = useQuery({
    ...collectionQuery(userId),
    enabled: !!userId,
  });

  const settings = useQuery({
    ...profileSettingsQuery(userId),
    enabled: !!userId,
  });

  const owned = useMemo(
    () => profileCards(
      cards.data ?? [],
      collection.data ?? []
    ),
    [cards.data, collection.data]
  );

  async function saveUsername() {
    const value = username.trim();

    if (
      !userId ||
      lock.current ||
      pseudo.isError ||
      pseudo.data !== null ||
      !value ||
      value.length > 30
    ) return;

    lock.current = true;
    setSaving(true);

    try {
      await claimPlayerUsername(userId, value);

      await Promise.all([
        client.invalidateQueries({
          queryKey: playerUsernameKey(userId),
        }),
        client.invalidateQueries({
          queryKey: gameQuery(userId).queryKey,
        }),
        client.invalidateQueries({
          queryKey: ["profile", userId],
        }),
      ]);

      toast.success("Pseudo définitif enregistré.");
    } catch (reason) {
      toast.error(
        reason instanceof Error
          ? reason.message
          : "Impossible d'enregistrer le pseudo."
      );

      await pseudo.refetch();
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  if (!session) {
    return <p>Connecte-toi pour accéder à ton profil.</p>;
  }

  const unavailable =
    game.isError ||
    collection.isError ||
    cards.isError ||
    pseudo.isError || settings.isError || appearance.isError;

  const loading =
    game.isPending ||
    collection.isPending ||
    cards.isPending ||
    pseudo.isPending || settings.isPending;

  if (unavailable) {
    return <div className="space-y-3">
      <p role="alert" className="text-destructive">
        Données du profil indisponibles.
      </p>
      <Button onClick={() => {
        void game.refetch();
        void collection.refetch();
        void cards.refetch();
        void pseudo.refetch();
        void settings.refetch();
        void appearance.refetch();
      }}>Réessayer</Button>
    </div>;
  }

  if (loading || !game.data || !collection.data || appearanceLevel === null) {
    return <p>Synchronisation du profil…</p>;
  }

  const portrait = owned[0]
    ? profilePortrait(owned[0])
    : null;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-violet-950 to-slate-950 p-5">
        <div className="flex items-center gap-4">
          {portrait?.src ? (
            <img
              src={portrait.src}
              alt={portrait.name}
              className="size-20 rounded-full border-2 border-amber-400 object-cover"
            />
          ) : (
            <div className="flex size-20 items-center justify-center rounded-full border-2 border-amber-400 bg-slate-900 text-3xl font-black text-amber-300">
              Z
            </div>
          )}

          <div>
            <h2 className="text-2xl font-black text-amber-200">
              {pseudo.data ?? game.data.username}
            </h2>
            <p className="text-sm text-muted-foreground">
              Joueur Zenkai Beta2
            </p>
            <p className="mt-1 font-bold">
              Niveau {game.data.level}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          ["Zen", game.data.coins],
          ["XP", game.data.xp],
          ["Cartes uniques", owned.length],
          ["Cartes possédées", collection.data.length],
        ] satisfies [string, number][]).map(([label, value]) => (
          <div key={label}
            className="rounded-xl border border-primary/25 bg-slate-900/70 p-3 text-center">
            <p className="text-xs text-muted-foreground">
              {label}
            </p>
            <strong className="text-xl text-amber-300">
              {value.toLocaleString("fr-FR")}
            </strong>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-xl border border-primary/25 p-4">
        <h3 className="font-bold">Pseudo du joueur</h3>

        {pseudo.data === null ? (
          <form
            className="space-y-3"
            onSubmit={event => {
              event.preventDefault();
              void saveUsername();
            }}
          >
            <Input
              aria-label="Pseudo définitif"
              placeholder="Choisis ton pseudo définitif"
              value={username}
              maxLength={30}
              required
              disabled={saving}
              onChange={event => setUsername(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Ton pseudo définitif doit être unique.
            </p>
            <Button
              type="submit"
              variant="hero"
              disabled={saving || !username.trim()}
            >
              Enregistrer mon pseudo
            </Button>
          </form>
        ) : (
          <p>
            {pseudo.data} · Pseudo définitif enregistré
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="font-bold text-amber-300">
          Aperçu de ta collection
        </h3>

        {!owned.length && (
          <p className="text-sm text-muted-foreground">
            Tu ne possèdes encore aucune carte.
          </p>
        )}

        <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
          {owned.slice(0, 8).map(item => {
            const image = profilePortrait(item);

            return (
              <div key={item.card.id}>
                {image.src && <img
                  src={image.src}
                  alt={image.name}
                  className="aspect-[2/3] w-full rounded-lg border border-amber-400/30 object-cover"
                />}
                <p className="mt-1 truncate text-xs">
                  {image.name}
                </p>
              </div>
            );
          })}
        </div>
      </section>



      {settings.data && cards.data && (
        <Beta2ProfileEditor
          key={userId}
          userId={userId}
          initial={settings.data}
          cards={cards.data}
          copies={collection.data}
          level={appearanceLevel}
        />
      )}

      {cards.data && <Wishlist key={userId} userId={userId} catalog={cards.data} />}
      <Beta2AccountSettings />

      <Button variant="glass" onClick={onSaved}>
        Fermer le profil
      </Button>
    </div>
  );
}
