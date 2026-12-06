import type { ComponentProps } from "react";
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
  previewGrayscale?: boolean;
};

export function ZoomableCard({
  preserveCinema = false,
  previewGrayscale = false,
  ...props
}: ZoomProps) {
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
    <Dialog>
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
  );
}

export function ZoomableCollectionCard(
  props: ComponentProps<typeof InspectableCard>
) {
  if (props.locked) {
    return <InspectableCard {...props} />;
  }

  return (
    <ZoomableCard
      {...props}
      preserveCinema
    />
  );
}
