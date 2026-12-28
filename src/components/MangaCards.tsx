import { CardBackArtwork } from "@/components/CardBackArtwork";
import { CARD_BACK_BY_PACK } from "@/lib/cards";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { mangaImage, type MangaMetadata } from "@/lib/manga-metadata";
import { mangaCatalogueKey, readMangaCatalogue, MANGA_XP, type MangaIssue } from "@/lib/manga.beta2";

const serialLabel = (serial: number, limit: number) => `${String(serial).padStart(3, "0")} / ${String(limit).padStart(3, "0")}`;
export function MangaCardView({ card, serial, issued }: { card: MangaMetadata; serial: number | null; issued?: number }) {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <article className="w-full min-w-0 text-center">
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-black">
        {!unavailable ? <img src={mangaImage(card.id)} alt={card.name} loading="lazy" decoding="async" className="h-full w-full object-contain" onError={() => setUnavailable(true)} /> :
          <p role="status" className="flex h-full items-center justify-center p-2 text-xs text-violet-200">Illustration indisponible</p>}
      </div>
      <h3 className="mt-2 text-sm font-bold text-violet-100">{card.name}</h3>
      <p className="text-xs text-muted-foreground">{card.series} · {card.subtitle}</p>
      <p className="mt-1 text-sm font-black tabular-nums text-violet-300">{serial === null ? "Non possédée" : serialLabel(serial, card.supplyLimit)}</p>
      {issued !== undefined && <p className="text-xs text-muted-foreground"><span className="mt-2 block w-full space-y-1"><span className="flex items-center justify-between gap-1 text-[10px]"><span>Distribués</span><strong className="text-violet-200 tabular-nums">{issued} / {card.supplyLimit}</strong></span><span role="progressbar" aria-label="Exemplaires distribués" aria-valuemin={0} aria-valuemax={card.supplyLimit} aria-valuenow={issued} className="block h-2.5 w-full overflow-hidden rounded-full bg-violet-950 border border-violet-400/20"><span className={"block h-full rounded-full transition-all duration-700 " + (issued >= card.supplyLimit ? "bg-gradient-to-r from-amber-500 to-yellow-300" : "bg-gradient-to-r from-violet-600 to-fuchsia-400")} style={{width: Math.min(100, Math.max(0, issued / card.supplyLimit * 100)) + "%"}} /></span><span className="block text-center text-[10px]">{issued >= card.supplyLimit ? "Stock mondial épuisé" : (card.supplyLimit - issued) + " restants"}</span></span></p>}
    </article>
  );
}

export function MangaRewardCards({ cards, onDone, backImage = CARD_BACK_BY_PACK.shonen }: { cards: readonly MangaIssue[]; onDone?: () => void; backImage?: string }) {
  const [revealedCount, setRevealedCount] = useState(0);
  const current = cards[revealedCount];
  useEffect(() => {
    if (!onDone || !cards.length || revealedCount < cards.length) return;
    const timer = window.setTimeout(onDone, 750);
    return () => window.clearTimeout(timer);
  }, [onDone, cards.length, revealedCount]);
  if (!cards.length) return null;
  if (onDone && !current) return <div className="mx-auto w-full max-w-[260px] manga-reveal-arrival"><MangaCardView card={cards[cards.length - 1]!.card} serial={cards[cards.length - 1]!.serial} /></div>;
  if (onDone && current) return (
    <section className="mx-auto flex w-full flex-col items-center gap-6 py-6 text-center">
      <div className="manga-reveal-scene relative isolate">
        <div aria-hidden className="manga-reveal-halo" />
        <button type="button" aria-label="Retourner la carte Manga" className="manga-reveal-back relative z-10 block aspect-[2.5/3.5] w-[min(260px,75vw)] overflow-visible rounded-xl bg-transparent p-0" onClick={() => setRevealedCount(n => Math.min(n + 1, cards.length))}>
          <CardBackArtwork image={backImage} />
          <div aria-hidden className="card-opening-rarity-outline pointer-events-none" data-card-rarity="manga" />
        </button>
      </div>
      <p className="font-display font-black tracking-widest text-violet-200">ASCENSION MANGA</p>
      <p className="text-sm text-muted-foreground">Clique pour retourner la carte {revealedCount + 1} / {cards.length}</p>
      {revealedCount > 0 && <div className="grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-3">{cards.slice(0, revealedCount).map(({card,serial,issueId}) => <div key={issueId} className="manga-reveal-arrival"><MangaCardView card={card} serial={serial} /></div>)}</div>}
    </section>
  );
  return (
    <section aria-label="Ascensions Manga obtenues" className="mx-auto my-6 w-full max-w-4xl rounded-2xl border border-violet-400/50 bg-violet-950/25 p-4 text-center sm:p-6">
      <h2 className="font-display text-2xl font-black text-violet-200">Ascension Manga</h2>
      <p className="mt-2 text-sm text-violet-100">{cards.length} carte(s) exceptionnelle(s) · +{(cards.length * MANGA_XP).toLocaleString("fr-FR")} XP</p>
      <div className="mx-auto mt-5 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map(({ card, serial, issueId, boosterIndex }, index) => <div key={issueId} className={onDone && index === cards.length - 1 ? "manga-reveal-arrival" : undefined}>
          <MangaCardView card={card} serial={serial} />
          <p className="mt-1 text-xs text-muted-foreground">Booster {boosterIndex} · carte bonus</p>
        </div>)}
      </div>
      {onDone && <Button variant="hero" type="button" className="mt-6 min-h-11 w-full sm:w-auto" onClick={onDone}>Continuer vers le récapitulatif</Button>}
    </section>
  );
}

export function MangaCollectionPanel({ userId }: { userId: string }) {
  const state = useQuery({ queryKey: mangaCatalogueKey(userId), queryFn: () => readMangaCatalogue(userId), enabled: !!userId, staleTime: 30_000, retry: false });
  // Aucun ancien compte, catalogue de secours ni fausse possession.
  const data = state.isError || state.isPlaceholderData ? undefined : state.data;
  return <section aria-label="Collection Ascension Manga" className="mt-8 rounded-2xl border border-violet-400/40 bg-violet-950/20 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-xl font-black text-violet-100">Ascension Manga</h2>
      <Button variant="glass" size="sm" disabled={state.isFetching} onClick={() => void state.refetch()}>Actualiser</Button>
    </div>
    {state.isError && <p role="alert" className="mt-3 text-sm text-destructive">Collection Manga indisponible. Réessaie.</p>}
    {!data && !state.isError && <p role="status" className="mt-3 text-sm text-muted-foreground">Chargement…</p>}
    {data && <>
      <p className="mt-2 text-sm text-violet-200">{data.cards.filter(c => c.serial !== null).length} / {data.cards.length} cartes publiées possédées</p>
      {!data.enabled ? <p className="mt-2 text-sm text-muted-foreground">Obtention Manga désactivée.</p> :
        data.rank === 0 ? <p className="mt-2 text-sm text-muted-foreground">Atteins Renaissance I pour pouvoir obtenir une Ascension Manga.</p> :
        <p className="mt-2 text-sm text-muted-foreground">Rang {data.rank} · {(data.rank / 10).toFixed(2).replace(".", ",")} % par booster classique éligible · {(data.rank / 5).toFixed(2).replace(".", ",")} % par booster Zenkai.</p>}
      {data.cards.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Aucune carte Manga publiée pour le moment.</p> :
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {data.cards.map(({card,serial,issued,packs}) => <div key={card.id}><MangaCardView card={card} serial={serial} issued={issued} /><p className="mt-1 text-center text-xs text-muted-foreground">{[...packs, "zenkai"].join(" · ")}</p></div>)}
        </div>}
    </>}
  </section>;
}
