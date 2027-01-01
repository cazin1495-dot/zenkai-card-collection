import { MangaArtwork, mangaSerialLabel } from "@/components/MangaCardArtwork";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { isEveilManga, isApotheoseManga, isEterniteManga, type MangaMetadata } from "@/lib/manga-metadata";
import { mangaCatalogueKey, readMangaCatalogue, type MangaChapter } from "@/lib/manga.beta2";

export function MangaCardView({ card, serial, issued, zoomable = false, summary = false, collectionGrid = false }: { card: MangaMetadata; serial: number | null; issued?: number; zoomable?: boolean; summary?: boolean; collectionGrid?: boolean }) {
  // Mixed card grids use the same geometry as AnimeCard.
  // Keep the entire Manga illustration, without stretching or cutting its frame.
  const artwork = summary || collectionGrid ? (
    <div className="aspect-[2.5/3.5] w-full">
      <MangaArtwork key={card.id} card={card} fill />
    </div>
  ) : <MangaArtwork key={card.id} card={card} />;
  return (
    <article className="w-full min-w-0 text-center">
      {zoomable && serial !== null ? (
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" aria-label={`Agrandir ${card.name}`} title="Agrandir la carte"
              className="relative block w-full min-w-0 cursor-zoom-in rounded-xl border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              {artwork}
            </button>
          </DialogTrigger>
          <DialogContent
            className="max-h-[96dvh] gap-2 overflow-y-auto rounded-2xl border-white/10 bg-black/95 p-3 pt-10 sm:p-4 sm:pt-10"
            style={{ width: "min(calc(100vw - 24px), 540px, calc(66.667dvh - 55px))", maxWidth: 540 }}>
            <DialogTitle className="sr-only">{card.name}</DialogTitle>
            <DialogDescription className="sr-only">Carte {isEterniteManga(card.id) ? "Éternité" : isApotheoseManga(card.id) ? "Apothéose" : isEveilManga(card.id) ? "Éveil" : "Ascension"} Manga en grand format.</DialogDescription>
            <MangaArtwork key={card.id} card={card} priority />
            <p className="text-center text-sm font-bold tabular-nums text-white">{mangaSerialLabel(serial, card.supplyLimit)}</p>
          </DialogContent>
        </Dialog>
      ) : artwork}
      {isEterniteManga(card.id) && <p className="mt-1 text-[10px] font-bold text-violet-300">MANGA IV · ÉTERNITÉ</p>}
      {isApotheoseManga(card.id) && <p className="mt-1 text-[10px] font-bold text-violet-300">MANGA III · APOTHÉOSE</p>}
      {isEveilManga(card.id) && <p className="mt-1 text-[10px] font-bold text-amber-300">MANGA II · ÉVEIL</p>}
      <h3 className="mt-2 text-sm font-bold text-violet-100">{card.name}</h3>
      <p className="text-xs text-muted-foreground">{card.series} · {card.subtitle}</p>
      <p className="mt-1 text-sm font-black tabular-nums text-violet-300">{serial === null ? "Non possédée" : mangaSerialLabel(serial, card.supplyLimit)}</p>
      {issued !== undefined && <p className="text-xs text-muted-foreground"><span className="mt-2 block w-full space-y-1"><span className="flex items-center justify-between gap-1 text-[10px]"><span>Distribués</span><strong className="text-violet-200 tabular-nums">{issued} / {card.supplyLimit}</strong></span><span role="progressbar" aria-label="Exemplaires distribués" aria-valuemin={0} aria-valuemax={card.supplyLimit} aria-valuenow={issued} className="block h-2.5 w-full overflow-hidden rounded-full bg-violet-950 border border-violet-400/20"><span className={"block h-full rounded-full transition-all duration-700 " + (issued >= card.supplyLimit ? "bg-gradient-to-r from-amber-500 to-yellow-300" : "bg-gradient-to-r from-violet-600 to-fuchsia-400")} style={{width: Math.min(100, Math.max(0, issued / card.supplyLimit * 100)) + "%"}} /></span><span className="block text-center text-[10px]">{issued >= card.supplyLimit ? "Stock mondial épuisé" : (card.supplyLimit - issued) + " restants"}</span></span></p>}
    </article>
  );
}

export function MangaCollectionPanel({ userId, chapter = "both" }: { userId: string; chapter?: "ascension" | "eveil" | "apotheose" | "eternite" | "both" }) {
  const state = useQuery({ queryKey: mangaCatalogueKey(userId), queryFn: () => readMangaCatalogue(userId), enabled: !!userId, staleTime: 30_000, retry: false });
  // Aucun ancien compte, catalogue de secours ni fausse possession.
  const data = state.isError || state.isPlaceholderData ? undefined : state.data;
  const onlyEternite = chapter === "eternite";
  const onlyApotheose = chapter === "apotheose";
  const onlyEveil = chapter === "eveil";
  return <section aria-label={onlyEternite ? "Collection Éternité Manga" : onlyApotheose ? "Collection Apothéose Manga" : onlyEveil ? "Collection Éveil Manga" : "Collection Ascension Manga"} className="mt-8 rounded-2xl border border-violet-400/40 bg-violet-950/20 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-xl font-black text-violet-100">{onlyEternite ? "Manga IV — Éternité" : onlyApotheose ? "Manga III — Apothéose" : onlyEveil ? "Éveil Manga · Chapitre II" : "Ascension Manga"}</h2>
      <Button variant="glass" size="sm" disabled={state.isFetching} onClick={() => void state.refetch()}>Actualiser</Button>
    </div>
    {state.isError && <p role="alert" className="mt-3 text-sm text-destructive">Collection Manga indisponible. Réessaie.</p>}
    {!data && !state.isError && <p role="status" className="mt-3 text-sm text-muted-foreground">Chargement…</p>}
    {data && <>
      {chapter !== "eveil" && !onlyApotheose && !onlyEternite && <MangaChapterGrid data={data} minRank={1} />}
      {onlyEternite && (data.eternite ? <MangaChapterGrid data={data.eternite} minRank={4} /> : <p>Catalogue Éternité indisponible.</p>)}
      {onlyApotheose && (data.apotheose ? <MangaChapterGrid data={data.apotheose} minRank={3} /> : <p>Catalogue Apothéose indisponible.</p>)}
      {onlyEveil && (data.eveil
        ? <MangaChapterGrid data={data.eveil} minRank={2} />
        : <p className="mt-3 text-sm text-muted-foreground">Catalogue Éveil Manga indisponible.</p>)}
      {chapter === "both" && data.eveil && <section className="mt-8 border-t border-amber-400/30 pt-6" aria-label="Collection Éveil Manga">
        <h3 className="font-display text-xl font-black text-amber-200">Éveil Manga · Chapitre II</h3>
        <MangaChapterGrid data={data.eveil} minRank={2} />
      </section>}
    </>}
  </section>;
}

function MangaChapterGrid({data,minRank}: {data: MangaChapter; minRank: 1 | 2 | 3 | 4}) {
  return <>
      <p className="mt-2 text-sm text-violet-200">{data.cards.filter(c => c.serial !== null).length} / {data.cards.length} cartes publiées possédées</p>
      {!data.enabled ? <p className="mt-2 text-sm text-muted-foreground">Obtention Manga désactivée.</p> :
        data.rank < minRank ? <p className="mt-2 text-sm text-muted-foreground">Atteins Renaissance {minRank === 4 ? "IV" : minRank === 3 ? "III" : minRank === 2 ? "II" : "I"} pour pouvoir obtenir une {minRank === 4 ? "Éternité" : minRank === 3 ? "Apothéose" : minRank === 2 ? "Éveil" : "Ascension"} Manga.</p> :
        <p className="mt-2 text-sm text-muted-foreground">Rang {data.rank} · {((data.rank - minRank + 1) / 100).toFixed(2).replace(".", ",")} % par booster classique éligible · {((data.rank - minRank + 1) / 50).toFixed(2).replace(".", ",")} % par booster Zenkai.</p>}
      {data.cards.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Aucune carte Manga publiée pour le moment.</p> :
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {data.cards.map(({card,serial,issued,packs}) => <div key={card.id}><MangaCardView card={card} serial={serial} issued={issued} zoomable /><p className="mt-1 text-center text-xs text-muted-foreground">{[...packs, "zenkai"].join(" · ")}</p></div>)}
        </div>}
  </>;
}
