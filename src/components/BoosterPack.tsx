import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { normalizeOpeningRarity, openingEffects, packSealToken } from "@/lib/pack-opening";
import { CARD_BACK_BY_PACK, PACK_ARTWORK } from "@/lib/cards";
import { BoosterArtwork } from "@/components/BoosterArtwork";
import { PackAura } from "@/components/PackAura";
import { mountMangaOpening } from "./manga-opening-engine";

export type PackState = "idle" | "opening" | "tearing";

export const PACK_TEAR_DURATION_MS = 2000;

const TEAR = 15;

const TEAR_EDGE = [
  "0% 15%", "7% 14.5%", "14% 15.8%",
  "21% 14.2%", "28% 15.5%", "35% 14.6%",
  "42% 16%", "49% 14.8%", "56% 15.6%",
  "63% 14.1%", "70% 15.4%", "77% 14.6%",
  "84% 16%", "91% 14.5%", "100% 15%",
].join(", ");

/** Decorative Manga page; the normal pack and receipt remain mounted underneath. */
function MangaOpeningPage({ category }: { category: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const source = canvas?.closest(".pack-opening-scene")?.querySelector<HTMLImageElement>(".pack-sleeve .pack-art-image");
    if (!canvas || !source || typeof CanvasRenderingContext2D === "undefined") return undefined;
    try {
      return mountMangaOpening(canvas, source, category, PACK_TEAR_DURATION_MS);
    } catch {
      // The original tear remains usable even if the decorative canvas fails.
      canvas.style.opacity = "0";
    }
    return undefined;
  }, [category]);
  return <canvas ref={ref} aria-hidden="true" className="manga-opening-page" />;
}

/** Pack opening with a horizontal tear and a card revealed behind it. */
export function BoosterPack({
  state = "idle",
  accent = "var(--primary)",
  category = "ZENKAI",
  artwork = PACK_ARTWORK,
  backImage = CARD_BACK_BY_PACK.shonen,
  beam,
  className,
  onTear,
  ultimate = false,
  showEffects = true,
  cleanPack = !showEffects,
}: {
  state?: PackState;
  accent?: string;
  category?: string;
  artwork?: string;
  backImage?: string;
  beam?: string | null;
  className?: string;
  onTear?: () => void;
  ultimate?: boolean;
  showEffects?: boolean;
  cleanPack?: boolean;
}) {
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);
  const beamColor = packSealToken(beam);
  const mangaBeam = beam === "manga";
  const duoSecretBeam = beam === "duo_secrete";
  const rarity = normalizeOpeningRarity(duoSecretBeam ? "secrete" : beam);
  const style = {
    "--accent": accent,
    "--beam": beam ? beamColor : accent,
    "--tear-position": `${TEAR}%`,
  } as CSSProperties;
  const tearing = state === "tearing";
  const effects = openingEffects(rarity);
  const packArt = () => (
    <div
      aria-hidden
      className="pack-art pack-art-css absolute inset-0 h-full w-full overflow-hidden rounded-xl"
    >
      <BoosterArtwork
        src={artwork}
        priority={state !== "idle"}
        alt=""
        className={cn("pack-art-image rounded-xl", showEffects && "drop-shadow-[0_15px_35px_rgba(168,85,247,0.35)]")}
      />
    </div>
  );

  return (
    <div
      data-rarity={rarity}
      data-opening-beam={mangaBeam ? "manga" : duoSecretBeam ? "duo_secrete" : undefined}
      data-state={state}
      data-clean-pack={cleanPack || mangaBeam ? "true" : undefined}
      data-celestial={showEffects && !mangaBeam && ultimate && state !== "idle" ? "true" : undefined}
      role={state === "opening" && onTear ? "button" : undefined}
      tabIndex={state === "opening" && onTear ? 0 : undefined}
      aria-label={state === "opening" && onTear ? "Déchirer le booster" : undefined}
      onPointerDown={(event) => {
        if (state !== "opening" || !onTear) return;
        swiped.current = false;
        startX.current = event.clientX;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (startX.current === null || state !== "opening" || !onTear) return;
        if (Math.abs(event.clientX - startX.current) >= 50) {
          startX.current = null;
          swiped.current = true;
          onTear();
        }
      }}
      onPointerUp={() => { startX.current = null; }}
      onPointerCancel={() => { startX.current = null; }}
      onClick={() => {
        if (swiped.current) {
          swiped.current = false;
          return;
        }
        if (state === "opening") onTear?.();
      }}
      onKeyDown={(event) => {
        if (state === "opening" && onTear && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onTear();
        }
      }}
      className={cn("pack-opening-scene rarity-opening relative touch-pan-y overflow-visible", className)}
      style={style}
    >
      {showEffects && !mangaBeam && <div aria-hidden className="pack-dynamic-aura pointer-events-none absolute" />}
      <span className="pack-category-badge mt-6">{category}</span>
      {showEffects && !mangaBeam && tearing && (
        <>
          <div aria-hidden className="pack-reflection pointer-events-none absolute" />
        </>
      )}
      <div
        className={cn(
          "pack-body relative mx-auto h-80 w-48 overflow-visible",
          showEffects && !mangaBeam && beam && state === "opening" && "pack-rarity-vibration",
        )}
      >
        {showEffects && !mangaBeam && state !== "idle" && (
          <PackAura tearing={tearing} ultimate={ultimate} />
        )}
        {showEffects && !mangaBeam && ultimate && state !== "idle" && (
          <div aria-hidden className="celestial-energy pointer-events-none">
            <div className="celestial-halo" />
            <div className="celestial-ring" />
            <div className="celestial-ring celestial-ring-secondary" />
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                className="celestial-particle"
                style={{
                  "--particle-x": `${Math.cos(i * Math.PI / 12) * 145}px`,
                  "--particle-y": `${Math.sin(i * Math.PI / 12) * 190}px`,
                  "--particle-delay": `${i * 65}ms`,
                } as CSSProperties}
              />
            ))}
            {tearing && <div className="celestial-burst" />}
          </div>
        )}
        {tearing ? (
          <>
            {!mangaBeam && !showEffects && (
              <>
                <div aria-hidden className="pack-rarity-beam pointer-events-none" />
                <div aria-hidden className="pack-rarity-mouth pointer-events-none" />
              </>
            )}
            <div aria-hidden className="pack-first-card absolute h-[268px] w-48 overflow-hidden rounded-xl bg-transparent">
              <img loading="eager" decoding="sync" fetchPriority="high"
                src={backImage}
                alt=""
                className={cn(
                  "h-full w-full bg-transparent object-cover object-center",
                  backImage === CARD_BACK_BY_PACK.protagoniste
                    ? "rounded-[inherit]"
                    : backImage === CARD_BACK_BY_PACK.shojo || backImage === CARD_BACK_BY_PACK.antagoniste
                    ? "scale-[1.22] rounded-[inherit]"
                    : cn("scale-[1.12]", backImage === CARD_BACK_BY_PACK.sport ? "rounded-[inherit]" : "rounded-xl"),
                )}
              />
            </div>
            <div
              className="pack-sleeve absolute inset-0"
              style={{ clipPath: `polygon(${TEAR_EDGE}, 100% 100%, 0% 100%)` }}
            >
              {packArt()}
            </div>
            <div
              className="pack-cap absolute inset-0"
            >
              <div
                className="pack-cap-peel absolute inset-0"
                style={{ clipPath: `polygon(0% 0%, 100% 0%, ${TEAR_EDGE.split(", ").reverse().join(", ")})` }}
              >
                {packArt()}
              </div>
            </div>
            {showEffects && !mangaBeam && <div aria-hidden className="pack-seal-light pointer-events-none absolute" />}
            {!mangaBeam && <div aria-hidden className="pack-foil-debris" hidden={!showEffects}>
              {Array.from({ length: 22 }, (_, i) => (
                <span
                  key={i}
                  className="pack-foil-fragment"
                  style={{
                    left: `${5 + (i * 13) % 90}%`,
                    "--foil-x": `${Math.cos(i * 2.4) * (65 + i * 5)}px`,
                    "--foil-y": `${-45 - (i * 17) % 115}px`,
                    "--foil-spin": `${180 + i * 97}deg`,
                    "--foil-delay": `${35 + (i % 5) * 18}ms`,
                  } as CSSProperties}
                />
              ))}
            </div>}
            {showEffects && !mangaBeam && (
              <>
            <div aria-hidden className="pack-seam-effects pointer-events-none absolute">
              {Array.from({ length: effects.sparks }, (_, i) => (
                <span
                  key={i}
                  className="pack-seam-spark absolute"
                  style={
                    {
                      "--spark-x": `${Math.cos(i * 2.4) * (70 + i * 4)}px`,
                      "--spark-y": `${-35 - ((i * 23) % 145)}px`,
                      left: `${18 + (i * 61) / Math.max(1, effects.sparks - 1)}%`,
                      animationDelay: `${90 + (i % 5) * 22}ms`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
              </>
            )}
            {showEffects && !mangaBeam && (<div
              aria-hidden
              className={cn(
                "pack-tear-flash pointer-events-none absolute inset-0",
                effects.jackpot && "pack-tear-flash-jackpot",
              )}
            />)}
          </>
        ) : (
          packArt()
        )}
      </div>
      {mangaBeam && tearing && <MangaOpeningPage category={category} />}
    </div>
  );
}
