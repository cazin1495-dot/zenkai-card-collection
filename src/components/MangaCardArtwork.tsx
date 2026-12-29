import { useState } from "react";
import { CardBackArtwork } from "@/components/CardBackArtwork";
import { CARD_BACK_BY_PACK } from "@/lib/cards";
import { mangaImage, type MangaMetadata } from "@/lib/manga-metadata";
import { cn } from "@/lib/utils";

export function mangaSerialLabel(serial: number, limit: number) {
  return `${String(serial).padStart(3, "0")} / ${String(limit).padStart(3, "0")}`;
}

/** Preserve the entire illustration, both in the catalogue and in its enlarged view. */
export function MangaArtwork({ card, priority = false, fill = false }: {
  card: MangaMetadata;
  priority?: boolean;
  fill?: boolean;
}) {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <div className={cn("relative w-full overflow-hidden rounded-xl bg-black", fill ? "h-full" : "aspect-[2/3]")}>
      {unavailable ? (
        <p role="status" className="flex h-full items-center justify-center p-2 text-xs text-violet-200">Illustration indisponible</p>
      ) : (
        <img src={mangaImage(card.id)} alt={card.name} loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"} decoding="async" className="h-full w-full object-contain"
          onError={() => setUnavailable(true)} />
      )}
    </div>
  );
}

/** Uses exactly the same 3D flip geometry and pack back as AnimeCard. */
export function MangaRevealArtwork({ card, flipped, backImage = CARD_BACK_BY_PACK.shonen }: {
  card: MangaMetadata;
  flipped: boolean;
  backImage?: string | undefined;
}) {
  return (
    <div className="flip-scene relative aspect-[2.5/3.5] w-full bg-transparent">
      <div className={cn("flip-inner size-full bg-transparent", flipped && "flipped")}>
        <div className="flip-face overflow-hidden rounded-xl bg-transparent" aria-hidden="true">
          <CardBackArtwork image={backImage} />
        </div>
        <div className="flip-face flip-front overflow-hidden rounded-xl bg-black" aria-hidden={!flipped}>
          {flipped && <MangaArtwork key={card.id} card={card} priority fill />}
        </div>
      </div>
    </div>
  );
}
