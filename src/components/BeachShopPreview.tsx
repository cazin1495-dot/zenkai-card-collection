import { CalendarDays, LockKeyhole, Sparkles, Sun, Waves } from "lucide-react";

/** A visual preview only: no offers, price, balance mutation or shop RPC. */
export function BeachShopPreview() {
  return (
    <div className="zenkai-beach-shop mt-8">
      <section className="zenkai-beach-hero" aria-labelledby="zenkai-beach-title">
        <div className="zenkai-beach-scene" aria-hidden="true" />
        <div className="zenkai-beach-shimmer" aria-hidden="true" />
        <div className="zenkai-beach-content">
          <span className="zenkai-beach-kicker"><Sun className="size-4" aria-hidden /> ÉVÉNEMENT ESTIVAL</span>
          <p className="zenkai-beach-brand">Z E N K A I</p>
          <h2 id="zenkai-beach-title" className="zenkai-beach-title">ÉDITION PLAGE</h2>
          <p className="zenkai-beach-intro">Soleil, océan et personnages inédits : une nouvelle collection se prépare sur les rivages de Zenkai.</p>
          <div className="zenkai-beach-launch"><CalendarDays className="size-5 shrink-0" aria-hidden /> Arrivée le 2 janvier 2027</div>
        </div>
        <div className="zenkai-beach-shore" aria-hidden="true" />
      </section>
      <section className="zenkai-beach-collection" aria-labelledby="zenkai-beach-collection-title">
        <div className="zenkai-beach-section-head">
          <span className="zenkai-beach-emblem"><Waves className="size-6" aria-hidden /></span>
          <div>
            <p className="zenkai-beach-overline">LA PROCHAINE COLLECTION</p>
            <h2 id="zenkai-beach-collection-title">Personnages Plage</h2>
          </div>
        </div>
        <div className="zenkai-beach-teaser" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div className="zenkai-beach-mystery" key={index}>
              <div className="zenkai-beach-mystery-inner"><Sparkles className="size-5" /><Sun className="size-12" /><span>ZENKAI</span><Waves className="size-7" /></div>
            </div>
          ))}
        </div>
        <div className="zenkai-beach-status"><LockKeyhole className="size-4 shrink-0" aria-hidden /> Collection en préparation — aucun achat disponible pour le moment.</div>
      </section>
    </div>
  );
}
