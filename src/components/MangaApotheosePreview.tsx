import { MangaArtwork } from "@/components/MangaCardArtwork";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { MANGA_APOTHEOSE_METADATA } from "@/lib/manga-metadata";

export function MangaApotheosePreview() {
  return <section aria-label="Manga III — Apothéose" className="rounded-2xl border border-violet-400/40 bg-violet-950/20 p-4 sm:p-6">
    <h2 className="font-display text-xl font-black text-violet-100">Manga III — Apothéose</h2>
    <p className="mt-2 text-sm text-violet-200">20 planches · 1 040 exemplaires mondiaux</p>
    <p className="mt-2 text-sm text-muted-foreground">Aperçu avant activation. Obtention désactivée. Possessions et stocks non disponibles.</p>
    <p className="mt-2 text-sm text-violet-200">Taux prévus au rang III : 0,01 % par booster classique compatible · 0,02 % par booster Zenkai.</p>
    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {MANGA_APOTHEOSE_METADATA.map(card => <article key={card.id} className="min-w-0 text-center">
        <Dialog><DialogTrigger asChild><button type="button" className="block w-full cursor-zoom-in" aria-label={`Agrandir ${card.name}`}><MangaArtwork card={card} /></button></DialogTrigger>
          <DialogContent className="max-h-[96dvh] overflow-y-auto bg-black/95 p-3 pt-10" style={{width: "min(calc(100vw - 24px), 540px, calc(66.667dvh - 55px))"}}><DialogTitle>{card.name}</DialogTitle><DialogDescription>{card.subtitle}</DialogDescription><MangaArtwork card={card} priority /></DialogContent>
        </Dialog>
        <h3 className="mt-2 text-sm font-bold text-violet-100">{card.name}</h3><p className="text-xs text-muted-foreground">{card.series} · {card.subtitle}</p><p className="mt-1 text-xs text-violet-200">Édition limitée à {card.supplyLimit} exemplaires</p>
      </article>)}
    </div>
  </section>;
}
