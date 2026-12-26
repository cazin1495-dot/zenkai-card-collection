import { DuoSecretReveal } from "@/components/secrets/DuoSecretReveal";
import { LightReveal } from "@/components/secrets/LightReveal";
import { GohanReveal } from "@/components/secrets/GohanReveal";
import { LeviReveal } from "@/components/secrets/LeviReveal";
import { BakugoReveal } from "@/components/secrets/BakugoReveal";
import { VegettoReveal } from "@/components/secrets/VegettoReveal";
import { IzukuReveal } from "@/components/secrets/IzukuReveal";
import { useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { SukunaReveal } from "@/components/secrets/SukunaReveal";
import { LuffyReveal } from "@/components/secrets/LuffyReveal";
import { getSoundPreferences, stopZenkaiSounds, unlockZenkaiAudio } from "@/lib/sfx";
import { AnimeCard } from "@/components/AnimeCard";
import { InspectableCard } from "@/components/Transcendance";
import { cardIdentity } from "@/lib/cards";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type ZoomProps = ComponentProps<typeof AnimeCard> & {
  preserveCinema?: boolean;
  allowSecretReplay?: boolean;
  previewGrayscale?: boolean;
};

export function ZoomableCard({
  preserveCinema = false,
  allowSecretReplay = false,
  previewGrayscale = false,
  ...props
}: ZoomProps) {
  const [open, setOpen] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const canReplay = allowSecretReplay && !props.locked && props.card.rarity === "secrete" && ["sukuna-secret", "luffy-secret", "izuku-secret", "bakugo-secret", "vegetto-secret", "levi-secret", "gohan-secret", "light-secret", "izuku-katsuki-duo-secret"].includes(props.card.id);
  const sound = replaying ? getSoundPreferences() : null;
  const identity = cardIdentity(
    props.card,
    props.transcended
  );

  // Ne pas reveler les cartes verrouillees
  // ou les cartes encore retournees.
  if (props.locked || props.flipped === false) {
    return <AnimeCard {...props} />;
  }

  const hasCinema =
    preserveCinema &&
    !!props.transcended &&
    !props.customTranscendance;

  return (
    <>
    <Dialog open={open && !replaying} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Agrandir ${identity.name}`}
          title="Agrandir la carte"
          className="relative block w-full min-w-0 cursor-zoom-in rounded-xl border-0 bg-transparent p-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <div
            className={previewGrayscale ? "grayscale" : undefined}
            data-preview-grayscale={previewGrayscale || undefined}
          >
            <AnimeCard {...props} />
          </div>
        </button>
      </DialogTrigger>

      <DialogContent
        className="max-h-[96dvh] gap-2 overflow-y-auto rounded-2xl border-white/10 bg-black/95 p-3 pt-10 sm:p-4 sm:pt-10"
        style={{
          width: "min(calc(100vw - 24px), 540px, calc(71.428dvh - 42px))",
          maxWidth: 540,
        }}
      >
        <DialogTitle className="sr-only">
          {identity.name}
        </DialogTitle>

        <DialogDescription className="sr-only">
          Carte Zenkai en grand format.
        </DialogDescription>

        <div
          className={`relative mx-auto w-full${previewGrayscale ? " grayscale" : ""}`}
          data-preview-grayscale={previewGrayscale || undefined}
        >
          {hasCinema ? (
            <InspectableCard
              card={props.card}
              transcended={!!props.transcended}
              customTranscendance={!!props.customTranscendance}
              count={props.count}
            />
          ) : (
            <AnimeCard
              {...props}
              className="w-full"
              flipped={true}
              compact={false}
              staticEffects={false}
              priority={true}
              preloadImages={false}
            />
          )}
        </div>

        {canReplay && (
          <button type="button" className="w-full rounded-xl border border-violet-400/50 bg-violet-950/70 px-4 py-3 text-sm font-bold text-violet-100 hover:bg-violet-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400" onClick={() => { stopZenkaiSounds(); unlockZenkaiAudio(); if (props.card.id === "levi-secret" || props.card.id === "gohan-secret" || props.card.id === "light-secret" || props.card.id === "izuku-katsuki-duo-secret") { flushSync(() => setReplaying(true)); } else { setReplaying(true); } }}>
            Rejouer la cinématique
          </button>
        )}

        {hasCinema && (
          <p className="text-center text-xs text-amber-300">
            Appuie sur la carte pour lancer sa cinematique
          </p>
        )}

        <p className="text-center text-[10px] text-white/50">
          Appuie en dehors de la carte pour fermer
        </p>
      </DialogContent>
    </Dialog>
    {canReplay && replaying && sound && (props.card.id === "luffy-secret" ? (
      <LuffyReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "izuku-secret" ? (
      <IzukuReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "bakugo-secret" ? (
      <BakugoReveal manualReplay soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "levi-secret" ? (
      <LeviReveal manualReplay soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "gohan-secret" ? (
      <GohanReveal manualReplay soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "light-secret" ? (
      <LightReveal manualReplay soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "izuku-katsuki-duo-secret" ? (
      <DuoSecretReveal manualReplay soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : props.card.id === "vegetto-secret" ? (
      <VegettoReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ) : (
      <SukunaReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => setReplaying(false)} />
    ))}
    </>
  );
}

export function ZoomableCollectionCard(
  { allowSecretReplay = true, ...props }: ComponentProps<typeof InspectableCard> & { allowSecretReplay?: boolean }
) {
  if (props.locked) {
    return <InspectableCard {...props} />;
  }

  return (
    <ZoomableCard
      {...props}
      preserveCinema
      allowSecretReplay={allowSecretReplay}
    />
  );
}
