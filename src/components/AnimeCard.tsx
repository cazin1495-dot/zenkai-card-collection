import { DuoSecretCard } from "@/components/secrets/DuoSecretCard";
import { LightCard } from "@/components/secrets/LightCard";
import { GohanCard } from "@/components/secrets/GohanCard";
import { LeviCard } from "@/components/secrets/LeviCard";
import { BakugoCard } from "@/components/secrets/BakugoCard";
import { VegettoCard, VegettoAura } from "@/components/secrets/VegettoCard";
import { IzukuCard } from "@/components/secrets/IzukuCard";
import { LuffyCard } from "@/components/secrets/LuffyCard";
import { SukunaCard } from "@/components/secrets/SukunaCard";
import { useId as useTranscendFrameId } from "react";
import { DuoFrame } from "@/components/DuoFrame";
import { ChristmasFrame } from "@/components/ChristmasFrame";
import { isEventExclusiveCardId } from "@/lib/event-card-policy";
import { DuoAstralEffect } from "@/components/DuoAstralEffect";
import { CUSTOM_TRANSCENDANCE_CARDS } from "@/lib/transcendance-cards";
import { useRef, useState, type PointerEvent } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { cardArt, cardIdentity, CARD_BACK_BY_PACK, isTranscendanceCatalogCard, RARITY, type Card, type Rarity } from "@/lib/cards";

type Props = {
  card: Card;
  backTheme?: CardBackTheme | undefined;
  flipped?: boolean | undefined;
  className?: string | undefined;
  count?: number | undefined;
  locked?: boolean | undefined;
  /** This copy evolved into Transcendance. */
  transcended?: boolean | undefined;
  /** This is a dedicated custom card, not an evolved copy. */
  customTranscendance?: boolean | undefined;
  compact?: boolean | undefined;
  staticEffects?: boolean | undefined;
  comparisonForm?: "base" | "awakened" | undefined;
  transformationKey?: number | undefined;
  priority?: boolean;
  preloadImages?: boolean | undefined;
};

export type CardBackTheme = { image: string };

export function displayRarity(card: Card, transcended?: boolean, customTranscendance?: boolean): Rarity {
  if (isEventExclusiveCardId(card.id)) return card.rarity;
  return transcended || customTranscendance || isTranscendanceCatalogCard(card) ? "transcendance" : card.rarity;
}

function CardIllustration({
  src,
  alt,
  className,
  fallbackClassName,
  imagePosition,
  imageScale,
  loading = "lazy",
  preload = false,
  ariaHidden = false,
}: {
  src: string;
  alt: string;
  className: string;
  fallbackClassName?: string | undefined;
  imagePosition?: string | undefined;
  imageScale?: number | undefined;
  loading?: "eager" | "lazy";
  preload?: boolean;
  ariaHidden?: boolean;
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const [loadedSource, setLoadedSource] = useState<string | null>(null);
  const fallback = (exposeToAccessibility: boolean) => (
    <div
      role={!ariaHidden && exposeToAccessibility ? "img" : undefined}
      aria-label={!ariaHidden && exposeToAccessibility ? alt || undefined : undefined}
      aria-hidden={ariaHidden || !exposeToAccessibility}
      className={cn(className, "card-art-fallback", fallbackClassName)}
    />
  );
   if (!src || failedSource === src) {
    return fallback(true);
  }
  return (
    <>
      {fallbackClassName && loadedSource !== src && fallback(false)}
      <img
        src={src}
        alt={alt}
        aria-hidden={ariaHidden}
        loading={preload ? "eager" : loading}
        decoding={preload || loading === "lazy" ? "async" : "sync"}
        fetchPriority={!preload && loading === "eager" ? "high" : "auto"}
        onLoad={() => setLoadedSource(src)}
        onError={() => setFailedSource(src)}
        className={cn(className, "object-cover zenkai-card-illustration")}
        style={{ objectPosition: imagePosition ?? "center top", transform: imageScale ? `scale(${imageScale})` : undefined }}
      />
    </>
  );
}

const TRANSCENDANCE_SPARKLES = [
  [9, 8, 16], [25, 12, 5], [42, 7, 10], [60, 13, 6], [76, 8, 14], [92, 12, 8],
  [15, 23, 5], [30, 26, 12], [48, 21, 4], [65, 27, 18], [81, 23, 6], [94, 29, 10],
  [8, 39, 10], [24, 35, 6], [40, 43, 14], [57, 36, 5], [73, 42, 8], [90, 37, 20],
  [13, 54, 6], [28, 59, 16], [45, 54, 5], [62, 61, 10], [78, 56, 4], [94, 63, 12],
  [8, 72, 14], [23, 77, 5], [39, 71, 8], [55, 79, 6], [71, 73, 18], [89, 78, 4],
  [15, 91, 6], [31, 86, 10], [47, 94, 16], [63, 88, 5], [80, 93, 12], [94, 88, 6],
] as const;
const SPARKLE_COLORS = ["#fde047", "#ff4ecd", "#00f5d4", "#c084fc", "#4ade80", "#ffffff"];

export function TranscendanceSparklesOverlay() {
  return (
    <div
      aria-hidden
      className="transcendance-sparkles-overlay"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 22,
        pointerEvents: "none",
        overflow: "hidden",
        borderRadius: "inherit",
      }}
    >
      <style>{`
        @keyframes transcendance-sparkles-twinkle {
          0%, 100% {
            opacity: 0.15;
            transform: translate(-8px, 10px) rotate(0deg) scale(0.45);
          }
          25% {
            opacity: 0.85;
            transform: translate(4px, -5px) rotate(45deg) scale(1.1);
          }
          50% {
            opacity: 1;
            transform: translate(12px, -14px) rotate(90deg) scale(1.4);
          }
          75% {
            opacity: 0.45;
            transform: translate(-4px, -8px) rotate(45deg) scale(0.8);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .transcendance-sparkle-light { animation: none !important; }
        }
      `}</style>
      {TRANSCENDANCE_SPARKLES.map(([x, y, size], i) => (
        <span key={`${x}-${y}`} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)" }}>
          <svg
            className="transcendance-sparkle-light"
            viewBox="0 0 24 24"
            fill="currentColor"
            style={{
              display: "block",
              width: size,
              height: size,
              color: SPARKLE_COLORS[(i * 5 + Math.floor(i / 6)) % SPARKLE_COLORS.length],
              opacity: 1,
              filter: "drop-shadow(0 0 6px currentColor)",
              transformBox: "fill-box",
              transformOrigin: "center",
              animationName: "transcendance-sparkles-twinkle",
              animationDuration: `${2.8 + (i % 4) * 0.4}s`,
              animationTimingFunction: "ease-in-out",
              animationDelay: `${-(i % 11) * 0.25}s`,
              animationIterationCount: "infinite",
            }}
          >
            {size <= 6 ? <circle cx="12" cy="12" r="7" /> : <path d="M12 0 Q14 10 24 12 Q14 14 12 24 Q10 14 0 12 Q10 10 12 0 Z" />}
          </svg>
        </span>
      ))}
    </div>
  );
}

/** Rainbow frame shared by all Transcendance cards. */
export function TranscendFrame() {
  const uid = useTranscendFrameId();

  const gradients = [
    {
      name: "top",
      vertical: false,
      stops: [
        [0, "#4333df"],
        [.18, "#425cf1"],
        [.32, "#35d9ff"],
        [.43, "#35ef9b"],
        [.50, "#74e82b"],
        [.61, "#f4f32a"],
        [.72, "#ff7356"],
        [.84, "#f72bd5"],
        [1, "#bd37f3"],
      ],
    },
    {
      name: "right",
      vertical: true,
      stops: [
        [0, "#bd37f3"],
        [.13, "#6325e9"],
        [.25, "#3457ff"],
        [.36, "#2dd8ff"],
        [.48, "#35ed8e"],
        [.56, "#8af22b"],
        [.65, "#fcf332"],
        [.74, "#ff694e"],
        [.81, "#ed38bd"],
        [.92, "#892ce9"],
        [1, "#5925e9"],
      ],
    },
    {
      name: "bottom",
      vertical: false,
      stops: [
        [0, "#305df1"],
        [.17, "#28bcf9"],
        [.31, "#27ee9b"],
        [.44, "#84ec2a"],
        [.58, "#ffef24"],
        [.69, "#ff684d"],
        [.80, "#f333be"],
        [.93, "#8b29ee"],
        [1, "#5925e9"],
      ],
    },
    {
      name: "left",
      vertical: true,
      stops: [
        [0, "#4333df"],
        [.16, "#3859ef"],
        [.31, "#34e2ff"],
        [.40, "#48ed83"],
        [.49, "#f7ed35"],
        [.58, "#ff4f8e"],
        [.69, "#de36d8"],
        [.82, "#6631e7"],
        [1, "#305df1"],
      ],
    },
  ] as const;

  const color = (side: string) =>
    `url(#${uid}-${side})`;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 size-full"
      data-transcend-frame="v2"
      viewBox="4 6 262 358"
      preserveAspectRatio="none"
    >
      <defs>
        {gradients.map(({ name, vertical, stops }) => (
          <linearGradient
            key={name}
            id={`${uid}-${name}`}
            gradientUnits="userSpaceOnUse"
            x1={vertical ? 0 : 10}
            y1={vertical ? 10 : 0}
            x2={vertical ? 0 : 260}
            y2={vertical ? 360 : 0}
          >
            {stops.map(([offset, shade]) => (
              <stop
                key={offset}
                offset={offset}
                stopColor={shade}
              />
            ))}
          </linearGradient>
        ))}
      </defs>

      {/* ZENKAI - Coins prismatiques */}
      <path d="M4 6 H24 L4 26 Z" fill={color("top")} />
      <path d="M246 6 H266 V26 Z" fill={color("top")} />
      <path d="M4 344 L24 364 H4 Z" fill={color("bottom")} />
      <path d="M266 344 V364 H246 Z" fill={color("bottom")} />

      <path
        d="M20 6 H250 Q253 6 256 9 L264 17 Q266 19 266 23 V347 Q266 350 263 353 L255 361 Q252 364 248 364 H22 Q18 364 15 361 L7 353 Q4 350 4 347 V23 Q4 19 7 16 L15 9 Q17 6 20 6Z M24 18 H246 L254 26 V344 L246 352 H24 L16 344 V26Z"
        fill="#292049"
        fillRule="evenodd"
      />

      {[0, 2.8, 5.6, 8.4].map((d) => (
        <g
          key={d}
          data-transcend-ring={d}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path
            d={`M${5.5+d} ${21+d*.4} L${20+d*.4} ${7.5+d} H${250-d*.4} L${264.5-d} ${21+d*.4}`}
            stroke={color("top")}
          />
          <path
            d={`M${264.5-d} ${21+d*.4} V${349-d*.4}`}
            stroke={color("right")}
          />
          <path
            d={`M${264.5-d} ${349-d*.4} L${250-d*.4} ${362.5-d} H${20+d*.4} L${5.5+d} ${349-d*.4}`}
            stroke={color("bottom")}
          />
          <path
            d={`M${5.5+d} ${349-d*.4} V${21+d*.4}`}
            stroke={color("left")}
          />
        </g>
      ))}
    </svg>
  );
}

export function SecretFrame() {
  const uid = useTranscendFrameId();

  const gradients = [
    {
      name: "top",
      vertical: false,
      stops: [
        [0, "#ffffff"],
        [.18, "#050505"],
        [.32, "#050505"],
        [.43, "#ffffff"],
        [.50, "#050505"],
        [.61, "#ffffff"],
        [.72, "#050505"],
        [.84, "#ffffff"],
        [1, "#ffffff"],
      ],
    },
    {
      name: "right",
      vertical: true,
      stops: [
        [0, "#ffffff"],
        [.13, "#050505"],
        [.25, "#ffffff"],
        [.36, "#050505"],
        [.48, "#ffffff"],
        [.56, "#050505"],
        [.65, "#ffffff"],
        [.74, "#050505"],
        [.81, "#ffffff"],
        [.92, "#050505"],
        [1, "#ffffff"],
      ],
    },
    {
      name: "bottom",
      vertical: false,
      stops: [
        [0, "#ffffff"],
        [.17, "#050505"],
        [.31, "#050505"],
        [.44, "#ffffff"],
        [.58, "#050505"],
        [.69, "#ffffff"],
        [.80, "#ffffff"],
        [.93, "#050505"],
        [1, "#ffffff"],
      ],
    },
    {
      name: "left",
      vertical: true,
      stops: [
        [0, "#ffffff"],
        [.16, "#050505"],
        [.31, "#050505"],
        [.40, "#ffffff"],
        [.49, "#ffffff"],
        [.58, "#050505"],
        [.69, "#ffffff"],
        [.82, "#ffffff"],
        [1, "#ffffff"],
      ],
    },
  ] as const;

  const color = (side: string) =>
    `url(#${uid}-${side})`;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 size-full"
      data-secret-frame="v2"
      viewBox="4 6 262 358"
      preserveAspectRatio="none"
    >
      <defs>
        {gradients.map(({ name, vertical, stops }) => (
          <linearGradient
            key={name}
            id={`${uid}-${name}`}
            gradientUnits="userSpaceOnUse"
            x1={vertical ? 0 : 10}
            y1={vertical ? 10 : 0}
            x2={vertical ? 0 : 260}
            y2={vertical ? 360 : 0}
          >
            {stops.map(([offset, shade]) => (
              <stop
                key={offset}
                offset={offset}
                stopColor={shade}
              />
            ))}
          </linearGradient>
        ))}
      </defs>

      {/* ZENKAI - Coins prismatiques */}
      <path d="M4 6 H24 L4 26 Z" fill={color("top")} />
      <path d="M246 6 H266 V26 Z" fill={color("top")} />
      <path d="M4 344 L24 364 H4 Z" fill={color("bottom")} />
      <path d="M266 344 V364 H246 Z" fill={color("bottom")} />

      <path
        d="M20 6 H250 Q253 6 256 9 L264 17 Q266 19 266 23 V347 Q266 350 263 353 L255 361 Q252 364 248 364 H22 Q18 364 15 361 L7 353 Q4 350 4 347 V23 Q4 19 7 16 L15 9 Q17 6 20 6Z M24 18 H246 L254 26 V344 L246 352 H24 L16 344 V26Z"
        fill="#111111"
        fillRule="evenodd"
      />

      {[0, 2.8, 5.6, 8.4].map((d) => (
        <g
          key={d}
          data-secret-ring={d}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path
            d={`M${5.5+d} ${21+d*.4} L${20+d*.4} ${7.5+d} H${250-d*.4} L${264.5-d} ${21+d*.4}`}
            stroke={color("top")}
          />
          <path
            d={`M${264.5-d} ${21+d*.4} V${349-d*.4}`}
            stroke={color("right")}
          />
          <path
            d={`M${264.5-d} ${349-d*.4} L${250-d*.4} ${362.5-d} H${20+d*.4} L${5.5+d} ${349-d*.4}`}
            stroke={color("bottom")}
          />
          <path
            d={`M${5.5+d} ${349-d*.4} V${21+d*.4}`}
            stroke={color("left")}
          />
        </g>
      ))}
    </svg>
  );
}

/** Trading card with a flip animation and a rarity-coloured frame. */
export function resolveCardIllustration(
  card: Card,
  transcended?: boolean,
  customTranscendance?: boolean,
): string {
  const rarity = displayRarity(card, transcended, customTranscendance);
  const rawArt = cardArt(
    card,
    isEventExclusiveCardId(card.id) ? false : transcended,
  );
  const cid = card.id.replace(/^custom-/, "");
  const cname = (card.name || "").trim().toLowerCase();
  const firstName = cname.split(" ")[0] ?? cname;

  const fbTr = !rawArt && rarity === "transcendance"
    ? CUSTOM_TRANSCENDANCE_CARDS.find((d) =>
        d.id === cid ||
        d.name.trim().toLowerCase() === cname ||
        (cname.length >= 4 && d.name.trim().toLowerCase().includes(firstName))
      )
    : undefined;

  const art = cid === "goku-black-rose-transcendance" && rarity === "transcendance"
    ? "/blackj%20goku%20rose.jpg"
    : (rawArt || fbTr?.image_url || "");
  return art;
}

export function AnimeCard({ preloadImages = false, card, backTheme, flipped = true, className, count, locked, transcended, customTranscendance, compact, staticEffects, comparisonForm, transformationKey = 0 , priority = false }: Props) {
  if (isEventExclusiveCardId(card.id)) {
    transcended = false;
    customTranscendance = false;
    comparisonForm = undefined;
    transformationKey = 0;
  }

  const rarity = displayRarity(card, transcended, customTranscendance);
  const r = RARITY[rarity];
  const christmas = card.id.startsWith("noel-");
   const art = card.id === "izuku-katsuki-duo-secret" && (!flipped || locked) ? "" : resolveCardIllustration(
    card, transcended, customTranscendance,
  );
  const identity = cardIdentity(card, transcended);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const interactive = rarity === "transcendance" && flipped && !locked && !staticEffects;
  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (preloadImages && event.pointerType === "touch") return;
    if (!interactive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    const target = tiltRef.current;
    if (!target) return;
    target.style.setProperty("--tilt-x", `${(0.5 - y) * 16}deg`);
    target.style.setProperty("--tilt-y", `${(x - 0.5) * 16}deg`);
    target.style.setProperty("--holo-x", `${x * 100}%`);
    target.style.setProperty("--holo-y", `${y * 100}%`);
    target.dataset["active"] = "true";
  }
  function resetTilt() {
    const target = tiltRef.current;
    if (!target) return;
    target.style.setProperty("--tilt-x", "0deg");
    target.style.setProperty("--tilt-y", "0deg");
    target.dataset["active"] = "false";
  }
  return (
    <div onPointerMove={tilt} onPointerDown={tilt} onPointerLeave={resetTilt} onPointerUp={resetTilt} onPointerCancel={resetTilt}
      className={cn("flip-scene relative aspect-[2.5/3.5] w-full bg-transparent", interactive && "holo-interactive", className)}>
      <div
        ref={tiltRef}
        data-transcendence-id={rarity === "transcendance" ? card.id : undefined}
        className={cn("relative size-full bg-transparent", interactive && "holo-tilt")}
      >
      {!christmas && !staticEffects && !locked && flipped && rarity === "mythique" && <div aria-hidden className="flame-aura" />}
      {!staticEffects && !locked && flipped && rarity === "transcendance" && <div aria-hidden className="premium-awakened-aura pointer-events-none absolute inset-0 z-0 rounded-2xl" />}
      {card.id === "vegetto-secret" && rarity === "secrete" && flipped && !locked && !staticEffects && <VegettoAura outside />}
      <div className={cn("flip-inner size-full bg-transparent", flipped && "flipped")}>
        <div
          className={cn(
            "flip-face grid place-items-center overflow-hidden rounded-xl bg-transparent",
            !backTheme && "card-back border border-border",
          )}
        >
          {backTheme ? (
            <div className="absolute inset-0 size-full overflow-hidden rounded-xl bg-transparent">
              <img
                src={backTheme.image}
                alt=""
                aria-hidden
                loading="eager"
                className={cn(
                  "h-full w-full object-cover object-center",
                  backTheme.image === CARD_BACK_BY_PACK.protagoniste
                    ? "rounded-[inherit]"
                    : backTheme.image === CARD_BACK_BY_PACK.shojo || backTheme.image === CARD_BACK_BY_PACK.antagoniste
                    ? "scale-[1.22] rounded-[inherit]"
                    : cn("scale-[1.12]", backTheme.image === CARD_BACK_BY_PACK.sport ? "rounded-[inherit]" : "rounded-xl"),
                )}
              />
            </div>
          ) : (
            <span className={cn("font-display font-bold tracking-[0.3em] text-foreground/70", compact ? "text-[10px]" : "text-xl")}>ZENKAI</span>
          )}
          {rarity === "transcendance" && !locked && <TranscendFrame />}
          {rarity === "secrete" && !locked && !flipped && <SecretFrame />}
        </div>

        <div
          data-compact={compact ? "true" : "false"}
          data-transcendence-id={rarity === "transcendance" ? card.id : undefined}
          className={cn("flip-face flip-front overflow-hidden rounded-2xl bg-transparent", locked ? "border border-border" : christmas ? "zenkai-christmas-front" : rarity === "transcendance" ? "reverse-card zenkai-transcendance-card" : r.glow)}
          style={{ backgroundColor: card.image_scale ? "#0a0a0a" : undefined }}
        >
          {card.id === "sukuna-secret" && !locked && (
            <div className="absolute inset-0 z-[60] bg-black">
              <SukunaCard staticEffects={!!staticEffects || !flipped} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "luffy-secret" && !locked && (
            <div className="absolute inset-0 z-[60] bg-black">
              <LuffyCard staticEffects={!!staticEffects || !flipped} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "izuku-secret" && !locked && (
            <div className="absolute inset-0 z-[60] bg-black">
              <IzukuCard staticEffects={!!staticEffects || !flipped} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "bakugo-secret" && !locked && (
            <div className="absolute inset-0 z-[60] bg-black">
              <BakugoCard staticEffects={!!staticEffects || !flipped} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "vegetto-secret" && rarity === "secrete" && !locked && (
            <div className="absolute inset-0 z-[60] bg-black">
              <VegettoCard staticEffects={!!staticEffects || !flipped} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "levi-secret" && rarity === "secrete" && !locked && flipped && (
            <div className="absolute inset-0 z-[60] bg-black">
              <LeviCard staticEffects={!!staticEffects} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "gohan-secret" && rarity === "secrete" && !locked && flipped && (
            <div className="absolute inset-0 z-[60] bg-black">
              <GohanCard staticEffects={!!staticEffects} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "light-secret" && rarity === "secrete" && !locked && flipped && (
            <div className="absolute inset-0 z-[60] bg-black">
              <LightCard staticEffects={!!staticEffects} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {card.id === "izuku-katsuki-duo-secret" && rarity === "secrete" && !locked && flipped && (
            <div className="absolute inset-0 z-[60] bg-black">
              <DuoSecretCard staticEffects={!!staticEffects} />
              {count && count > 1 ? <span className="absolute right-2 top-2 rounded-full bg-black/80 px-2 py-1 text-xs font-bold text-white">{"x"}{count}</span> : null}
            </div>
          )}
          {christmas && !locked && flipped && (
            <ChristmasFrame staticEffects={staticEffects} />
          )}
          {comparisonForm ? (
            <div className={cn("form-portrait-stack absolute inset-0 overflow-hidden", rarity === "transcendance" && !locked && "z-20")} data-form={comparisonForm}>
              <CardIllustration preload={preloadImages}
                src={cardArt(card, false)}
                imagePosition={card.image_position}
                imageScale={card.image_scale}
                alt={comparisonForm === "base" ? cardIdentity(card, false).name : ""}
                ariaHidden={comparisonForm !== "base"}
                loading="eager"
                className="form-portrait form-portrait-base absolute inset-0 size-full"
              />
              <CardIllustration preload={preloadImages}
                src={cardArt(card, true)}
                imagePosition={card.image_position}
                imageScale={card.image_scale}
                alt={comparisonForm === "awakened" ? cardIdentity(card, true).name : ""}
                ariaHidden={comparisonForm !== "awakened"}
                loading="eager"
                className="form-portrait form-portrait-awakened absolute inset-0 size-full"
              />
            </div>
          ) : art ? (
            <CardIllustration preload={preloadImages}
              src={art}
              imagePosition={card.image_position}
              imageScale={card.image_scale}
              alt={identity.name}
              fallbackClassName={customTranscendance ? "custom-transcendance-fallback" : undefined}
              loading={priority ? "eager" : "lazy"}
              className={cn(
                rarity === "transcendance" && !locked
                  ? "reverse-art z-20 h-full w-full mix-blend-normal opacity-100"
                  : "size-full",
                locked && "silhouette",
              )}
            />
          ) : null}
          {!staticEffects && rarity === "transcendance" && !locked && <TranscendanceSparklesOverlay />}
          {!christmas && !staticEffects && (rarity === "legendaire" || rarity === "mythique") && !locked && (
            <div className="holo-sheen pointer-events-none absolute inset-0 animate-sheen" />
          )}
          {rarity === "transcendance" && !locked && <TranscendFrame />}
          {rarity === "duo" && !locked && flipped && !staticEffects && <DuoAstralEffect cardId={card.id} />}
          {rarity === "duo" && !locked && <DuoFrame innerGlow={flipped && !staticEffects} />}
          <div className={cn(
            "absolute inset-x-0 top-0 flex items-start justify-between gap-1",
            christmas && "christmas-card-header",
            rarity === "transcendance" && !locked ? "z-30 transcendance-card-header" : rarity === "duo" && !locked ? "z-30 duo-card-header" : "z-10",
            compact ? rarity === "transcendance" && !locked ? "p-[7px]" : "p-1" : "p-2.5",
          )}>
            <span
              className={cn(
                "inline-flex min-w-0 items-center gap-1 rounded-md font-semibold uppercase",
                rarity === "transcendance" && !locked ? "premium-rarity-badge" : "bg-background/85 backdrop-blur",
                compact ? "px-1.5 py-px text-[7px]" : rarity === "transcendance" ? "px-1.5 py-0.5 text-[8px]" : "px-2.5 py-0.5 text-[10px]",
                locked ? "text-muted-foreground" : r.text,
              )}
            >
              {rarity === "transcendance" && !locked && <Star aria-hidden className={cn("shrink-0", compact ? "size-2" : "size-3")} />}
              {card.id === "izuku-katsuki-duo-secret" && rarity === "secrete" ? "Duo Secrète" : r.label}
            </span>
            {count && count > 1 ? (
              <span className="shrink-0 rounded-full bg-gradient-primary px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground">×{count}</span>
            ) : null}
          </div>

          {rarity === "duo" && !locked ? (
            <div
              data-duo-nameplate="v2"
              className="duo-card-label pointer-events-none absolute inset-x-[7%] bottom-[10.7%] z-20 text-center"
              style={{
                containerType: "inline-size",
                padding: "1% 2%",
                borderRadius: "7px",
                background: "linear-gradient(180deg, rgba(15,10,35,.08), rgba(15,10,35,.35))",
                borderBottom: "1px solid rgba(216,180,254,.90)",
                boxShadow: "0 2px 6px rgba(168,85,247,.28)",
              }}
            >
              <span
                className="block italic font-semibold text-white"
                style={{
                  fontFamily: "Georgia, Times New Roman, serif",
                  fontSize: identity.name.length > 20
                    ? "clamp(6px, 5.8cqw, 20px)"
                    : "clamp(7px, 6.6cqw, 23px)",
                  lineHeight: 1.15,
                  letterSpacing: ".01em",
                  overflowWrap: "anywhere",
                  textShadow: "0 1px 3px #000, 0 0 7px rgba(192,132,252,.45)",
                }}
              >
                {identity.name}
              </span>
              <span
                data-duo-series
                className="block font-medium"
                style={{
                  color: "#e9d5ff",
                  fontSize: "clamp(6px, 4.2cqw, 15px)",
                  lineHeight: 1.15,
                  marginTop: "2px",
                  overflowWrap: "anywhere",
                  textShadow: "0 1px 3px #000",
                }}
              >
                {identity.title.replace(/\s*·\s*DUO-\d+\s*$/i, "").trim() || card.series}
              </span>
            </div>
          ) : (
          <div className={cn(
            rarity === "duo" && !locked
              ? "duo-card-label absolute bottom-[12%] inset-x-[6%] z-20 text-center bg-gradient-to-t from-black/85 via-black/55 to-transparent rounded-md [&_.truncate]:whitespace-normal [&_.truncate]:break-words [&_.truncate]:overflow-visible [&_.truncate]:text-clip"
              : "premium-glass-label absolute inset-x-0 bottom-0",
            christmas && "christmas-card-label",
            rarity === "transcendance" && !locked ? "z-30" : rarity === "duo" && !locked ? "z-20" : "z-10",
            rarity === "duo" && !locked
              ? compact ? "px-1 py-1" : "px-2 py-2"
              : rarity === "transcendance" && !locked
                ? compact ? "p-1" : "px-2 py-1.5"
                : compact ? "p-1.5 pt-4" : "p-3 pt-6",
          )}>
            <p className={cn(
              "font-bold leading-tight",
              rarity === "transcendance" && !locked
                ? "tcg-nameplate font-display"
                : "font-display",
              compact ? "truncate text-[9px]" : "text-xs sm:text-sm",
            )}>
              {locked ? "???" : identity.name}
            </p>
            {(!compact || christmas) && (
              <p className={cn("font-medium", rarity === "transcendance" ? "text-[9px] leading-tight" : "text-[11px]", locked ? "text-muted-foreground" : christmas ? "text-amber-200" : r.text)}>
                {locked ? card.series ?? "Non obtenue" : identity.title}
              </p>
            )}
            {rarity === "transcendance" && !locked && (
              <div className="relic-signature mt-1 flex items-center justify-between gap-1">
                <span className={cn("relic-seal", compact ? "text-[5px]" : "text-[7px]")}>✦ TRANSCENDANCE ✦</span>
                <span className={cn("tcg-collector-number font-semibold tabular-nums", compact ? "text-[6px]" : "text-[8px]")}>
                  {card.transcendance_series_number ?? (card.id === "al-246" ? "ZEN-001-TR" : `ZEN-${String(card.sort_order + 1).padStart(3, "0")}-TR`)}
                </span>
              </div>
            )}
          </div>
          )}

        </div>
      </div>
      {comparisonForm === "awakened" && transformationKey > 0 && <div key={transformationKey} aria-hidden className="form-energy-transition pointer-events-none absolute inset-0 z-20">
        <div className="premium-form-flash absolute inset-0 rounded-2xl" />
        <div className="premium-form-sweep absolute inset-0 overflow-hidden rounded-2xl" />
        <div className="premium-form-ring absolute" />
      </div>}
      </div>
    </div>
  );
}
