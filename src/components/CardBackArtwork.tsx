import { cn } from "@/lib/utils";
import { CARD_BACK_BY_PACK } from "@/lib/cards";

export function CardBackArtwork({ image }: { image: string }) {
  return (
    <div className="absolute inset-0 size-full overflow-hidden rounded-xl bg-transparent">
              <img
                src={image}
                alt=""
                aria-hidden
                loading="eager"
                className={cn(
                  "h-full w-full object-cover object-center",
                  image === CARD_BACK_BY_PACK.protagoniste
                    ? "rounded-[inherit]"
                    : image === CARD_BACK_BY_PACK.shojo || image === CARD_BACK_BY_PACK.antagoniste
                    ? "scale-[1.22] rounded-[inherit]"
                    : cn("scale-[1.12]", image === CARD_BACK_BY_PACK.sport ? "rounded-[inherit]" : "rounded-xl"),
                )}
              />
            </div>
  );
}
