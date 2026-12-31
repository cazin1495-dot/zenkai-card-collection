import { DuoSecretReveal } from "@/components/secrets/DuoSecretReveal";
import { LightReveal } from "@/components/secrets/LightReveal";
import { GohanReveal } from "@/components/secrets/GohanReveal";
import { LeviReveal } from "@/components/secrets/LeviReveal";
import { BakugoReveal } from "@/components/secrets/BakugoReveal";
import { VegettoReveal } from "@/components/secrets/VegettoReveal";
import { IzukuReveal } from "@/components/secrets/IzukuReveal";
import { prepareIzukuAudio } from "@/components/secrets/izuku-engine.js";
import { LuffyReveal } from "@/components/secrets/LuffyReveal";
import { SukunaReveal } from "@/components/secrets/SukunaReveal";
import { getSoundPreferences, playCardRevealSound, stopZenkaiSounds, unlockZenkaiAudio } from "@/lib/sfx";
import { preloadImages } from "@/lib/preload-images";
import { MangaRevealArtwork, mangaSerialLabel } from "@/components/MangaCardArtwork";
import { MangaRevealAura } from "@/components/MangaRevealAura";
import { mangaImage } from "@/lib/manga-metadata";
import type { MangaIssue } from "@/lib/manga.beta2";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal, flushSync } from "react-dom";
import { ChevronRight, FastForward, Hand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimeCard, displayRarity, resolveCardIllustration, type CardBackTheme } from "@/components/AnimeCard";
import { RARITY, RARITY_ORDER, TRANSCEND_CHANCE_LABEL, rarityRank, type PulledCard } from "@/lib/cards";
import { cn } from "@/lib/utils";
import { openingEffects, RARITY_GLOW_CONFIG } from "@/lib/pack-opening";
import { useFavoriteCards } from "@/lib/favorites";

const SWIPE_DISTANCE = 50;
const TRANSCENDANCE_REVEAL_MS = 3000;
const DUO_REVEAL_MS = 3400;
const DUO_FLIP_MS = 1700;
const EMPTY_MANGA: readonly MangaIssue[] = [];

export function NewCardBadge({ inRow = false }: { inRow?: boolean }) {
  return <span className={cn("rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-black shadow-md", !inRow && "absolute right-0 top-0 z-30")}>NOUVEAU</span>;
}

type Props = {
  cards: PulledCard[];
  /** Server-issued bonus cards, shown last in the very same reveal sequence. */
  mangaCards?: readonly MangaIssue[] | undefined;
  onDone: () => void;
  /** Awakening outcome per copy (userCardId). */
  awakened?: Record<string, "transcended" | "failed">;
  onAwaken?: (userCardId: string, r: "transcended" | "failed") => void;
  backTheme?: CardBackTheme;
  transcendRate?: number | undefined;
  transcendRateNote?: string;
  transcendanceGuaranteed?: boolean;
  /** Ghost Pack cards are revealed manually, without rarity or full skip. */
  ghostPack?: boolean;
  /** Guaranteed final rewards must each be flipped manually. */
  lockSkip?: boolean;
  progressOffset?: number;
  progressTotal?: number;
  completionLabel?: string;
  onSecretCinematicChange?: ((active: boolean) => void) | undefined;
  /** Explicit opt-in: only the Secret Seal needs this media handoff. */
  secretSealAudio?: boolean;
};

/** Tap once to reveal, tap again to advance; swipe reveals without also advancing. */
export function CardReveal({
  cards,
  mangaCards = EMPTY_MANGA,
  onDone,
  awakened = {},
  onAwaken,
  backTheme,
  transcendRate,
  transcendRateNote = "TAUX STANDARD",
  transcendanceGuaranteed = false,
  ghostPack = false,
  lockSkip = false,
  progressOffset = 0,
  progressTotal,
  completionLabel = "Voir le récapitulatif",
  onSecretCinematicChange,
  secretSealAudio = false,
}: Props) {
  const transcendRateLabel = transcendanceGuaranteed
    ? "GARANTIE"
    : transcendRate === undefined
    ? TRANSCEND_CHANCE_LABEL.replace(".", ",")
    : `${transcendRate.toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} %`;

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [revealSequence, setRevealSequence] = useState(false);
  const [sequenceKind, setSequenceKind] =
    useState<"transcendance" | "duo" | "secrete">("transcendance");
  const [impactOrigin, setImpactOrigin] = useState<{ x: number; y: number } | null>(null);
  const { favoriteCardIds } = useFavoriteCards();
  const cardScene = useRef<HTMLDivElement | null>(null);
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);
  const lastSoundIndex = useRef(-1);
  useEffect(() => () => stopZenkaiSounds(), []);

  useEffect(() => {
    if (!revealSequence || sequenceKind === "secrete") return;
    const finish = () => {
      swiped.current = false;
      if (sequenceKind === "duo") setFlipped(true);
      setRevealSequence(false);
    };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = (event: MediaQueryListEvent) => { if (event.matches) finish(); };
    const updateOrigin = () => {
      const bounds = cardScene.current?.getBoundingClientRect();
      if (bounds) setImpactOrigin({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
    };
    const timer = window.setTimeout(
      finish,
      sequenceKind === "duo" ? DUO_REVEAL_MS : TRANSCENDANCE_REVEAL_MS
    );
    const duoFlipTimer = sequenceKind === "duo"
      ? window.setTimeout(() => setFlipped(true), DUO_FLIP_MS)
      : undefined;
    motion.addEventListener("change", onMotionChange);
    window.addEventListener("resize", updateOrigin);
    window.addEventListener("scroll", updateOrigin, true);
    updateOrigin();
    if (motion.matches) finish();
    return () => {
      window.clearTimeout(timer);
      if (duoFlipTimer !== undefined) window.clearTimeout(duoFlipTimer);
      motion.removeEventListener("change", onMotionChange);
      window.removeEventListener("resize", updateOrigin);
      window.removeEventListener("scroll", updateOrigin, true);
    };
  }, [revealSequence, sequenceKind]);

  function getEffectiveRarity(candidate: PulledCard) {
    return displayRarity(candidate.card, awakened[candidate.userCardId] === "transcended" || candidate.transcended, candidate.customTranscendance);
  }

  function getRarityLevel(candidate: PulledCard): number {
    return RARITY_ORDER.length - 1 - rarityRank(getEffectiveRarity(candidate));
  }

  const total = cards.length + mangaCards.length;

  useEffect(() => {
    const upcoming = cards.slice(index + 1, index + 4).map(candidate =>
      resolveCardIllustration(
        candidate.card,
        awakened[candidate.userCardId] === "transcended" || candidate.transcended,
        candidate.customTranscendance,
      )
    );
    // The bonus artwork is preloaded just like the upcoming classic cards.
    const from = Math.max(0, index - cards.length);
    const to = Math.max(0, index + 4 - cards.length);
    for (const issue of mangaCards.slice(from, to)) upcoming.push(mangaImage(issue.card.id));
    preloadImages(upcoming);
  }, [cards, mangaCards, index, awakened]);

  const item = cards[index];
  const manga = index >= cards.length ? mangaCards[index - cards.length] : undefined;
  if (!item && !manga) return null;
  const card = item?.card;
  const cardId = card?.id;
  const state = item ? awakened[item.userCardId] : undefined;
  const transcended = state === "transcended" || item?.transcended === true;
  const customTranscendance = item?.customTranscendance === true;
  const rarity = item ? getEffectiveRarity(item) : null;
  const isTranscendence = rarity === "transcendance";
  const rarityText = rarity ? RARITY[rarity].text : "text-white";
  const rarityLabel = cardId === "izuku-katsuki-duo-secret" && rarity === "secrete" ? "Duo Secrète" : rarity ? RARITY[rarity].label : "Manga";
  const visualRarity = rarity === "secrete" && !flipped ? "commune" : rarity ?? "manga";
  // Manga has its own printed-ink aura before the flip; keep its neutral glow config.
  const glow = RARITY_GLOW_CONFIG[visualRarity === "manga" ? "commune" : visualRarity];
  const isLast = index === total - 1;
  const glowStyle: CSSProperties & { "--rarity-glow-color": string } = {
    "--rarity-glow-color": glow.color,
  };

  function flip() {
    if (flipped || revealSequence) return;
    if (lastSoundIndex.current === index) return;
    lastSoundIndex.current = index;
    if (manga) {
      // The Manga is always a new personal discovery. Reuse the normal flip sound.
      playCardRevealSound("commune", true);
      setFlipped(true);
      setDragX(0);
      return;
    }
    if (!item || !rarity) return;
    if (cardId !== "luffy-secret") playCardRevealSound(rarity, item.isNew ?? false);
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if ((cardId === "sukuna-secret" || cardId === "luffy-secret" || cardId === "izuku-secret" || cardId === "bakugo-secret" || cardId === "vegetto-secret" || cardId === "levi-secret" || cardId === "gohan-secret" || cardId === "light-secret" || cardId === "izuku-katsuki-duo-secret") && rarity === "secrete" && !reducedMotion) {
      stopZenkaiSounds();
      if (secretSealAudio) {
        // Stop the seal music first, then unlock the cinematic on this gesture.
        onSecretCinematicChange?.(true);
        if (cardId === "izuku-secret") {
          const prefs = getSoundPreferences();
          if (prefs.enabled && prefs.boosters && prefs.volume > 0) prepareIzukuAudio();
        } else {
          unlockZenkaiAudio();
        }
      } else if (cardId === "levi-secret" || cardId === "gohan-secret" || cardId === "light-secret" || cardId === "izuku-katsuki-duo-secret") {
        onSecretCinematicChange?.(true);
        unlockZenkaiAudio();
      } else {
        if (cardId === "bakugo-secret" || cardId === "vegetto-secret") unlockZenkaiAudio();
        onSecretCinematicChange?.(true);
      }
      if (cardId === "levi-secret" || cardId === "gohan-secret" || cardId === "light-secret" || cardId === "izuku-katsuki-duo-secret") {
        // Commit the native secret video during the gesture, before Safari loses activation.
        flushSync(() => { setSequenceKind("secrete"); setRevealSequence(true); });
      } else {
        setSequenceKind("secrete");
        setRevealSequence(true);
      }
    } else if (rarity === "duo" && !reducedMotion) {
      setSequenceKind("duo");
      setRevealSequence(true);
    } else {
      setFlipped(true);
      if (isTranscendence && !reducedMotion) {
        setSequenceKind("transcendance");
        setRevealSequence(true);
      }
    }
    setDragX(0);
  }

  function next() {
    if (revealSequence) return;
    stopZenkaiSounds();
    if (isLast) {
      onDone();
      return;
    }
    setFlipped(false);
    setDragX(0);
    startX.current = null;
    swiped.current = false;
    setIndex((i) => i + 1);
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    swiped.current = false;
    if (flipped || revealSequence) return;
    startX.current = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    if (startX.current === null || flipped) return;
    const dx = e.clientX - startX.current;
    setDragX(dx);
    if (Math.abs(dx) > SWIPE_DISTANCE) {
      swiped.current = true;
      startX.current = null;
      // A touch pointermove is not an activation gesture on iOS. Wait for release for native secret videos.
      if ((cardId !== "levi-secret" && cardId !== "gohan-secret" && cardId !== "light-secret" && cardId !== "izuku-katsuki-duo-secret") || rarity !== "secrete") flip();
    }
  }
  function onPointerUp() {
    if (swiped.current && !flipped && !revealSequence && (cardId === "levi-secret" || cardId === "gohan-secret" || cardId === "light-secret" || cardId === "izuku-katsuki-duo-secret") && rarity === "secrete") {
      flip(); return;
    }
    if (startX.current === null) return;
    startX.current = null;
    setDragX(0);
  }

  function activateCard() {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (revealSequence) return;
    if (flipped) next();
    else flip();
  }

  const minTargetLevel = item ? Math.max(3, getRarityLevel(item) + 1) : Infinity;
  const nextRareIndex = cards.findIndex(
    (candidate, candidateIndex) => candidateIndex > index && getEffectiveRarity(candidate) !== "secrete" && getRarityLevel(candidate) >= minTargetLevel,
  );
  const nextRare = cards[nextRareIndex];
  const nextRareRarity = nextRare ? getEffectiveRarity(nextRare) : null;

  function skipToNextRare() {
    if (ghostPack || lockSkip) return;
    if (!revealSequence && rarity === "secrete" && !flipped) { flip(); return; }
    if (!revealSequence && nextRareIndex >= 0) {
      stopZenkaiSounds();
      const secretIndex = cards.findIndex((candidate, i) => i > index && i < nextRareIndex && getEffectiveRarity(candidate) === "secrete");
      setIndex(secretIndex >= 0 ? secretIndex : nextRareIndex);
      setFlipped(false);
      setDragX(0);
      startX.current = null;
      swiped.current = false;
    }
  }

  function fullSkip() {
    if (ghostPack || lockSkip) return;
    if (revealSequence && sequenceKind === "secrete") return;
    if ((rarity === "secrete" || manga) && !flipped) { flip(); return; }
    const secretIndex = cards.findIndex((candidate, i) => i > index && getEffectiveRarity(candidate) === "secrete");
    const nextMangaIndex = Math.max(cards.length, index + 1);
    const protectedIndex = secretIndex >= 0 ? secretIndex : nextMangaIndex < total ? nextMangaIndex : -1;
    if (protectedIndex >= 0) {
      stopZenkaiSounds();
      setRevealSequence(false);
      setIndex(protectedIndex);
      setFlipped(false);
      setDragX(0);
      startX.current = null;
      swiped.current = false;
      return;
    }
    stopZenkaiSounds();
    if (revealSequence && sequenceKind === "duo") setFlipped(true);
    setRevealSequence(false);
    onDone();
  }

  const sound = getSoundPreferences();
  return (
    <div className="flex w-full flex-col items-center bg-transparent">
      {revealSequence && sequenceKind === "secrete" && cardId === "sukuna-secret" && <SukunaReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "luffy-secret" && <LuffyReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "izuku-secret" && <IzukuReveal strictSealAudio={secretSealAudio} soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "bakugo-secret" && <BakugoReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "vegetto-secret" && <VegettoReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "levi-secret" && <LeviReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "gohan-secret" && <GohanReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "light-secret" && <LightReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {revealSequence && sequenceKind === "secrete" && cardId === "izuku-katsuki-duo-secret" && <DuoSecretReveal soundEnabled={sound.enabled && sound.boosters} volume={sound.volume / 100} onDone={() => { swiped.current = false; setFlipped(true); setRevealSequence(false); onSecretCinematicChange?.(false); }} />}
      {card && revealSequence && sequenceKind === "duo" && createPortal(
        <div className="duo-cinematic">
          <div
            role="status"
            aria-label="Révélation Duo"
            className="duo-cinematic-visual"
          >
            <div aria-hidden="true">
              <div className="duo-cinematic-stars" />

              <div className="duo-cinematic-energy duo-cinematic-energy-left" />
              <div className="duo-cinematic-energy duo-cinematic-energy-right" />

              <div className="duo-cinematic-impact" />
              <div className="duo-cinematic-wave" />
              <div className="duo-cinematic-wave duo-cinematic-wave-second" />

              <div className="duo-cinematic-particles">
                {Array.from({ length: 32 }, (_, i) => {
                  const angle = i * Math.PI * 2 / 32;
                  const distance = 100 + (i % 5) * 25;
                  return (
                    <span
                      key={i}
                      style={{
                        "--duo-x": `${Math.cos(angle) * distance}px`,
                        "--duo-y": `${Math.sin(angle) * distance}px`,
                        "--duo-color": i % 2 ? "#ff36b7" : "#00ddff",
                      } as CSSProperties}
                    />
                  );
                })}
              </div>

              <div className="duo-cinematic-card">
                <div className="duo-cinematic-halo" />
                <div className="relative z-10">
                  <AnimeCard
                    priority
                    card={card}
                    flipped={flipped}
                    transcended={transcended}
                    customTranscendance={customTranscendance}
                    backTheme={backTheme}
                  />
                </div>
              </div>

              <div className="duo-cinematic-title">
                <strong>DUO</strong>
                <span>LIEN EXCEPTIONNEL</span>
              </div>
            </div>
          </div>

          {!ghostPack && !lockSkip && <Button
            variant="glass"
            size="sm"
            onClick={fullSkip}
            className="duo-cinematic-skip"
          >
            Full Skip
          </Button>}
        </div>,
        document.body
      )}

      {revealSequence && sequenceKind === "transcendance" && createPortal(
        <>
        <div className="transcendence-blackout fixed inset-0 z-[100] grid place-items-center overflow-hidden">
          <div role="status" aria-label="Révélation Transcendance" className="transcendence-blackout-content pointer-events-none relative grid w-full place-items-center">
            <div aria-hidden className="transcendence-rift" />
            <div aria-hidden className="transcendence-invocation-ring transcendence-invocation-ring-gold" />
            <div aria-hidden className="transcendence-invocation-ring transcendence-invocation-ring-rainbow" />
            <div aria-hidden className="transcendence-blackout-stars">
              {Array.from({ length: 6 }, (_, i) => <span key={i}>✦</span>)}
            </div>
            <div aria-hidden className="transcendence-blackout-title-glow">
              <p className="transcendence-blackout-title">
                {"✦ TRANSCENDANCE ✦".split("").map((letter, index) => (
                  <span key={index} className="transcendence-blackout-letter" style={{ animationDelay: `${0.5 + index * 0.06}s, 0s` }}>{letter === " " ? "\u00a0" : letter}</span>
                ))}
              </p>
              <p className="transcendence-blackout-subtitle">ÉVEIL ULTIME · {transcendRateLabel}</p>
              <p className="transcendence-blackout-rate-note">{transcendRateNote}</p>
            </div>
          </div>
          <div aria-hidden className="transcendence-blackout-flash pointer-events-none absolute inset-0" />
          {!ghostPack && !lockSkip && <Button variant="glass" size="sm" onClick={fullSkip} className="absolute bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-6 z-10 min-h-11">Full Skip</Button>}
        </div>
        <div aria-hidden className="transcendence-slam-overlay pointer-events-none fixed inset-0 z-[101] overflow-hidden">
          {[0, 1].map((wave) => (
            <div key={wave} className={cn("transcendence-shockwave", wave === 1 && "transcendence-shockwave-second")}
              style={{ left: impactOrigin?.x ?? "50%", top: impactOrigin?.y ?? "50%" }} />
          ))}
        </div>
        </>,
        document.body,
      )}
      <div
        className="zenkai-reveal-progress mb-4 flex max-w-full flex-wrap items-center justify-center gap-2"
        aria-label={`Carte ${progressOffset + index + 1} sur ${progressTotal ?? total}`}
      >
        {Array.from({ length: progressTotal ?? total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 rounded-full transition-all duration-500",
              i < progressOffset + index
                ? "w-6 bg-foreground/60"
                : i === progressOffset + index
                  ? "w-10 bg-gradient-primary"
                  : "w-6 bg-muted",
            )}
          />
        ))}
      </div>

      <div
        ref={cardScene}
        className={cn(
          "zenkai-reveal-scene relative isolate bg-transparent",
          openingEffects(visualRarity).suspense && "card-reveal-premium",
          isTranscendence && "card-reveal-transcendence mt-9",
        )}
        data-rarity={visualRarity}
        data-transcendence-id={isTranscendence ? cardId : undefined}
        data-transcendence-sequence={
          isTranscendence && revealSequence
            ? "active"
            : undefined
        }
        data-revealed={flipped ? "true" : "false"}
      >
        <div
          aria-hidden
          className="rarity-glow-layer"
          data-glow={glow.effect}
          data-particle-tone={glow.particleTone}
          data-revealed={flipped ? "true" : "false"}
          style={glowStyle}
        >
          <div className="rarity-glow-blur" />
          <div className="rarity-glow-secondary" />
          {flipped && glow.flash && <div className="rarity-glow-flash" />}
          {isTranscendence && flipped && <div className="transcendence-reveal-flash" />}
          {Array.from({ length: glow.particles }, (_, particle) => (
            <span className="rarity-glow-particle" key={particle} />
          ))}
        </div>
        {rarity === "secrete" && !flipped && !revealSequence && (
          <div aria-hidden className="secret-reveal-aura">
            <div className="secret-aura-dark" />
            <div className="secret-aura-light" />
            {Array.from({ length: 16 }, (_, i) => <span key={i} className="secret-aura-particle" />)}
          </div>
        )}
        {isTranscendence && flipped && <>
          <div aria-hidden className="transcendence-divine-rays pointer-events-none" />
          <div className="transcendence-ultimate-seal pointer-events-none">
            <span>✦ TRANSCENDANCE ULTIME · {transcendRateLabel} ✦</span>
            <small>{transcendRateNote}</small>
          </div>
        </>}
        {isTranscendence && flipped && <div aria-hidden className="transcendence-arrival-stars pointer-events-none">
          {Array.from({ length: 12 }, (_, i) => <span key={i}>✦</span>)}
        </div>}
        <div
          key={`card-${index}`}
          className={cn(
            "relative z-10 bg-transparent",
            isTranscendence && flipped && "transcendence-card-settled",
            isTranscendence && revealSequence ? "transcendence-card-arrival"
              : flipped && glow.shake && !isTranscendence ? "rarity-micro-shake"
                : !flipped && "animate-card-in",
          )}
        >
          {manga && !flipped && <MangaRevealAura />}
          {ghostPack && Array.from({ length: Math.max(0, cards.length - index - 1) }, (_, layer) => (
            <div key={layer} aria-hidden="true" className="ghost-deck-layer" style={{
              "--ghost-depth": cards.length - index - 1 - layer,
            } as CSSProperties} />
          ))}
          <Button
            type="button"
            variant="ghost"
            onClick={activateCard}
            aria-disabled={revealSequence || undefined}
            tabIndex={revealSequence ? -1 : undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              if ((cardId === "levi-secret" || cardId === "gohan-secret" || cardId === "light-secret" || cardId === "izuku-katsuki-duo-secret") && rarity === "secrete") swiped.current = false;
              startX.current = null;
              setDragX(0);
            }}
            aria-label={flipped ? `${card?.name ?? manga?.card.name}, ${rarityLabel}` : "Retourner la carte"}
            className="zenkai-reveal-card relative block h-auto w-[min(260px,calc(100vw-2rem))] cursor-pointer touch-pan-y select-none rounded-none bg-transparent p-0 transition-transform hover:bg-transparent sm:w-[310px]"
            style={{
              transform: dragX
                ? `translateX(${dragX * 0.4}px) rotate(${dragX * 0.06}deg)`
                : undefined,
            }}
          >
            <div className={cn("card-reveal-flip bg-transparent", isTranscendence && !flipped && "transcendence-card-anticipation")}>
              {manga ? (
                <MangaRevealArtwork card={manga.card} flipped={flipped} backImage={backTheme?.image} />
              ) : card && (
                <AnimeCard priority card={card} flipped={flipped} transcended={transcended} customTranscendance={customTranscendance} backTheme={backTheme} />
              )}
              {!isTranscendence && (
                <div
                  aria-hidden
                  className="card-opening-rarity-outline pointer-events-none"
                  data-card-rarity={visualRarity}
                />
              )}
            </div>
          </Button>
          {flipped && (manga || item?.isNew || (cardId && favoriteCardIds.includes(cardId))) && (
            <div className="pointer-events-none absolute right-0 top-0 z-30 flex gap-1">
              {(manga || item?.isNew) && <NewCardBadge inRow />}
              {cardId && favoriteCardIds.includes(cardId) && <span className="rounded-full border border-amber-300/70 bg-violet-950 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.7)]">★ FAVORI</span>}
            </div>
          )}
        </div>
      </div>

      <div className="zenkai-reveal-actions mt-6 flex min-h-24 flex-col items-center gap-3 text-center">
        {flipped ? (
          <div className="flex flex-col items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-700 [animation-delay:500ms] [animation-fill-mode:both]">
            <p className={cn("font-display text-xs font-bold uppercase tracking-[0.3em]", rarityText)}>
              {rarityLabel}
            </p>
            {manga && <p className="text-sm font-bold tabular-nums text-white">
              {manga.card.name} · {mangaSerialLabel(manga.serial, manga.card.supplyLimit)}
            </p>}
            <div className="flex flex-col items-center gap-2">
              <Button variant="hero" size="lg" className="rounded-full" onClick={next} disabled={revealSequence}>
                {isLast ? completionLabel : "Carte suivante"}
                <ChevronRight />
              </Button>
            </div>
          </div>
        ) : (
          <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Hand className="size-4 animate-bounce" /> Clique ou glisse la carte pour la retourner
          </p>
        )}
      </div>
      <div aria-hidden className="card-reveal-skip-spacer" />
      {!ghostPack && !lockSkip && typeof document !== "undefined" && createPortal(
      <div className="card-reveal-skip-dock">
        {nextRareRarity && (
          <Button variant="ghost" size="sm" onClick={skipToNextRare} disabled={revealSequence} className={cn(
            nextRareRarity === "transcendance"
              ? "bg-gradient-to-r from-amber-400 via-violet-600 to-amber-400 font-bold text-white shadow-[0_0_16px_rgba(251,191,36,0.5)] hover:bg-transparent hover:text-white hover:brightness-110"
              : nextRareRarity === "mythique"
                ? "bg-rose-600 font-bold text-white shadow-[0_0_12px_var(--rarity-mythique)] hover:bg-rose-500 hover:text-white"
                : nextRareRarity === "legendaire"
                  ? "bg-amber-500 font-bold text-black hover:bg-amber-400 hover:text-black"
                  : "bg-purple-600/80 text-white hover:bg-purple-500 hover:text-white",
          )}>
            <FastForward /> Skip → Prochaine {RARITY[nextRareRarity].label}
          </Button>
        )}
        {!revealSequence && <Button variant="glass" size="sm" onClick={fullSkip}>Full Skip</Button>}
      </div>,
      document.body
      )}
    </div>
  );
}
