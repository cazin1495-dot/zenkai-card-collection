import { ProfileAvatarAura } from "@/components/ProfileAvatarAura";
import { adventProfileCosmetic } from "@/lib/advent-profile";
import {
  useState,
  type ReactElement,
  type CSSProperties,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Crown, Sparkles, Trophy, Layers } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FriendWishlist } from "@/components/FriendWishlist";
import { AnimeCard } from "@/components/AnimeCard";
import { MangaCardView } from "@/components/MangaCards";
import { mangaMetadata } from "@/lib/manga-metadata";
import { cardsQuery } from "@/lib/queries";
import { cardArt } from "@/lib/cards";
import { PROFILE_FRAMES } from "@/lib/player-profile";
import type { CosmeticCategory } from "@/lib/profile-cosmetics";
import { savedProfileCosmetic } from "@/lib/profile-appearance";
import {
  DEFAULT_CUSTOM_BANNER,
  customBannerGradient,
} from "@/lib/profile-banner";
import { PROFILE_BANNERS } from "@/lib/subscription-profile";
import {
  friendProfileQuery,
  type FriendProfile,
} from "@/lib/friend-profile.beta2";

function FriendPortrait({
  username,
  image,
}: {
  username: string;
  image: string | null;
}) {
  const [failed, setFailed] = useState(false);

  return image && !failed ? (
    <img
      loading="lazy"
      decoding="async"
      src={image}
      alt={`Avatar de ${username}`}
      onError={() => setFailed(true)}
    />
  ) : (
    <span>
      {username.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function FriendProfileHeader({
  profile,
}: {
  profile: FriendProfile;
}) {
  function activeCosmetic(category: CosmeticCategory) {
    return savedProfileCosmetic(category, profile.equipped_cosmetics[category], profile.effective_level);
  }

  const progressionFrame = activeCosmetic("frame");
  const progressionAura = activeCosmetic("aura");
  const progressionCrown = activeCosmetic("crown");
  const progressionBanner = activeCosmetic("banner");

  const customBanner =
    progressionBanner?.id === "banniere_personnalisable"
      ? profile.custom_banner ?? DEFAULT_CUSTOM_BANNER
      : undefined;

  const banner = PROFILE_BANNERS.find(item =>
    item.id === profile.banner
  ) ?? PROFILE_BANNERS[0];

  const image = profile.avatar_card_id
    ? cardArt({
        id: profile.avatar_card_id,
        image_url: profile.avatar_url ?? "",
      }, profile.avatar_transcended) || null
    : profile.avatar_url;

  const frame = profile.avatar_frame;

  return (
    <section
      className={`rounded-2xl border border-amber-400/30 bg-gradient-to-br p-5 max-sm:p-3 ${
        progressionBanner
          ? `profile-progression-banner profile-banner-${progressionBanner.id}`
          : banner.className
      }`}
      style={customBanner ? {
        "--profile-banner-gradient":
          customBannerGradient(customBanner),
      } as CSSProperties : undefined}
    >
      {customBanner && (
        <span
          aria-hidden
          className={`profile-banner-pattern profile-banner-pattern-${customBanner.pattern}`}
        />
      )}

      <div className="flex flex-wrap items-center gap-4 max-sm:gap-3 sm:gap-5">
        <div className={`profile-progression-avatar${progressionAura ? " profile-progression-avatar--aura" : ""}`}>
          {progressionAura && <ProfileAvatarAura auraId={progressionAura.id} />}

          {progressionCrown && (
            <Crown
              role="img"
              aria-label={progressionCrown.name}
              className={`profile-progression-crown profile-crown-${progressionCrown.id}`}
            />
          )}

          <div
            className={`profile-frame ${
              progressionFrame
                ? `profile-frame-progression profile-frame-${progressionFrame.id}`
                : `profile-frame-${frame}`
            }`}
            aria-label={
              progressionFrame?.name ??
              `Cadre ${PROFILE_FRAMES.find(item => item.id === frame)?.name}`
            }
          >
            <div className="profile-frame-image">
              <FriendPortrait
                key={image ?? ""}
                image={image}
                username={profile.username}
              />
            </div>

            {!progressionFrame && frame === "rainbow" && (
              <Sparkles
                aria-hidden
                className="profile-frame-sparkle size-5"
              />
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="break-words font-display text-xl font-black text-amber-200 max-sm:text-lg">
            {profile.username}
          </p>
          <p className="mt-1 break-words text-sm font-bold text-violet-200"
            style={{ color: adventProfileCosmetic("title", profile.equipped_title)?.color }}>
            {profile.equipped_title}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/75">
            {profile.bio || "Une nouvelle aventure commence."}
          </p>
        </div>
      </div>
    </section>
  );
}

function FriendProfileContent({
  viewerId,
  friendId,
}: {
  viewerId: string;
  friendId: string;
}) {
  const query = useQuery(
    friendProfileQuery(viewerId, friendId)
  );

  const cards = useQuery(cardsQuery);

  if (query.isError) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Ce profil est indisponible. Vérifie que vous êtes toujours amis.
        </p>
        <Button
          variant="glass"
          onClick={() => void query.refetch()}
        >
          Réessayer
        </Button>
      </div>
    );
  }

  if (!query.data) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Chargement du profil…
      </p>
    );
  }

  const profile = query.data;

  const byId = new Map(
    (cards.data ?? []).map(card => [card.id, card])
  );

  const capacity = 8 +
    Number(profile.effective_level >= 45) +
    Number(profile.effective_level >= 90) +
    Number(profile.effective_level >= 210) +
    Number(profile.effective_level >= 315);

  const slots = Array.from(
    { length: capacity },
    (_, index) => profile.showcase[index] ?? null
  );

  return (
    <div className="min-w-0 space-y-5">
      <FriendProfileHeader profile={profile} />

      <section
        aria-label="Statistiques du joueur"
        className="grid grid-cols-2 gap-3"
      >
        <div className="min-w-0 rounded-xl border border-amber-400/20 bg-surface p-3">
          <Trophy className="size-5 text-amber-300" />
          <p className="mt-2 text-xs text-muted-foreground">
            Niveau
          </p>
          <p className="text-xl font-black text-amber-200">
            {profile.level}
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-violet-400/20 bg-surface p-3">
          <Layers className="size-5 text-violet-300" />
          <p className="mt-2 text-xs text-muted-foreground">
            Cartes différentes
          </p>
          <p className="text-xl font-black text-violet-200">
            {profile.collection_count}
          </p>
        </div>
      </section>

      <section
        aria-label="Vitrine de Collection"
        className="space-y-3"
      >
        <h3 className="text-lg font-bold text-amber-200">
          Vitrine de Collection
        </h3>
        <p className="text-xs text-muted-foreground">
          Les cartes favorites de {profile.username}.
        </p>

        {cards.isError ? (
          <div role="alert" className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Impossible de charger les illustrations.
            </p>
            <Button
              variant="glass"
              onClick={() => void cards.refetch()}
            >
              Réessayer
            </Button>
          </div>
        ) : cards.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Chargement de la vitrine…
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {slots.map((slot, index) => {
              const card = slot
                ? byId.get(slot.card_id)
                : undefined;

              const mangaCard = slot?.manga ? mangaMetadata(slot.card_id) : undefined;
              return (
                <div key={index} className="min-w-0">
                  {mangaCard && slot?.manga ? (
                    <MangaCardView card={mangaCard} serial={slot.manga.serial} zoomable collectionGrid />
                  ) : card && slot ? (
                    <AnimeCard
                      card={card}
                      transcended={slot.transcended}
                    />
                  ) : (
                    <div className="grid aspect-[2/3] place-items-center rounded-xl border border-dashed border-amber-400/30 bg-violet-950/20 p-3 text-center text-xs text-muted-foreground">
                      {slot
                        ? "Carte indisponible"
                        : "Emplacement libre"}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {!cards.isError && cards.data && (
        <FriendWishlist
          viewerId={viewerId}
          friendId={friendId}
          catalog={cards.data}
        />
      )
      }
    </div>
  );
}

export function FriendProfileDialog({
  viewerId,
  friendId,
  username,
  trigger,
}: {
  viewerId: string;
  friendId: string;
  username: string;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] w-[96vw] max-w-5xl overflow-y-auto border-amber-400/30 bg-slate-950 p-3 max-sm:max-h-[88dvh] max-sm:gap-3 max-sm:rounded-2xl sm:p-6">
        <DialogHeader className="max-sm:pr-7 max-sm:text-left">
          <DialogTitle>
            Profil de {username}
          </DialogTitle>
          <DialogDescription>
            Profil de ton ami · Consultation uniquement
          </DialogDescription>
        </DialogHeader>

        {open && (
          <FriendProfileContent
            viewerId={viewerId}
            friendId={friendId}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
