import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BeachShopMusic } from "./BeachShopMusic";
import { ArrowLeft, CalendarDays, LibraryBig, LockKeyhole, ShoppingBag, Sparkles, Sun, Waves } from "lucide-react";

/** Full-width theme for the boutique route only; the global site header is untouched. */
export function BeachShopShell({ children, balance }: { children: ReactNode; balance?: ReactNode }) {
  return (
    <div className="zenkai-beach-page" data-beach-theme="v2">
      <div className="zenkai-beach-landscape" aria-hidden="true" />
      <div className="zenkai-beach-page-inner">
        <header className="zenkai-beach-page-head">
          <div>
            <p className="zenkai-beach-page-kicker"><ShoppingBag className="size-4" aria-hidden /> BOUTIQUE ZENKAI</p>
            <h1>Boutique</h1>
            <BeachShopMusic />
          </div>
          {balance != null && <div className="zenkai-beach-wallet">{balance}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function BeachShopLinks() {
  return (
    <nav className="zenkai-beach-links" aria-label="Navigation de la boutique Plage">
      <Link to="/collection" className="zenkai-beach-link zenkai-beach-link-primary"><LibraryBig className="size-5 shrink-0" aria-hidden /> Ma collection</Link>
      <Link to="/" className="zenkai-beach-link"><ArrowLeft className="size-5 shrink-0" aria-hidden /> Retour aux boosters</Link>
    </nav>
  );
}

/** A visual preview only: no offers, price, balance mutation or shop RPC. */
export function BeachShopPreview({ offers }: { offers?: ReactNode } = {}) {
  return (
    <div className="zenkai-beach-shop">
      <section className="zenkai-beach-hero" aria-labelledby="zenkai-beach-title">
        <div className="zenkai-beach-scene" aria-hidden="true" />
        <div className="zenkai-beach-shimmer" aria-hidden="true" />
        <div className="zenkai-beach-content">
          <span className="zenkai-beach-kicker"><Sun className="size-4" aria-hidden /> ÉVÉNEMENT ESTIVAL</span>
          <p className="zenkai-beach-brand">Z E N K A I</p>
          <h2 id="zenkai-beach-title" className="zenkai-beach-title">ÉDITION PLAGE</h2>
          <p className="zenkai-beach-intro">{offers ? "Soleil, océan et personnages inédits : découvre la collection exclusive sur les rivages de Zenkai." : "Soleil, océan et personnages inédits : une nouvelle collection se prépare sur les rivages de Zenkai."}</p>
          <div className="zenkai-beach-launch"><CalendarDays className="size-5 shrink-0" aria-hidden /> {offers ? "Collection 2027" : "Arrivée le 2 janvier 2027"}</div>
        </div>
        <div className="zenkai-beach-hero-decoration" aria-hidden="true">
          <span className="zenkai-beach-sun-disc"><Sun /></span>
          <span className="zenkai-beach-destination">ZENKAI ISLAND</span>
          <span className="zenkai-beach-destination-sub">SUMMER COLLECTION</span>
        </div>
        <div className="zenkai-beach-shore" aria-hidden="true" />
      </section>
      {offers ?? <section className="zenkai-beach-collection" aria-labelledby="zenkai-beach-collection-title">
        <div className="zenkai-beach-collection-copy">
          <div className="zenkai-beach-section-head">
            <span className="zenkai-beach-emblem"><Waves className="size-6" aria-hidden /></span>
            <div>
              <p className="zenkai-beach-overline">LA PROCHAINE COLLECTION</p>
              <h2 id="zenkai-beach-collection-title">Personnages Plage</h2>
            </div>
          </div>
          <p className="zenkai-beach-collection-intro">Une escale au soleil, une nouvelle série à découvrir. Prépare ta collection pour le prochain événement.</p>
          <div className="zenkai-beach-status"><LockKeyhole className="size-4 shrink-0" aria-hidden /> Collection en préparation — aucun achat disponible pour le moment.</div>
        </div>
        <div className="zenkai-beach-teaser" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div className="zenkai-beach-mystery" key={index}>
              <div className="zenkai-beach-mystery-inner"><Sparkles className="size-5" /><Sun className="size-12" /><span>ZENKAI</span><Waves className="size-7" /></div>
            </div>
          ))}
        </div>
      </section>}
      <div className="zenkai-beach-endnote"><Waves className="size-4" aria-hidden /> Rendez-vous sur les rivages de Zenkai.</div>
    </div>
  );
}
