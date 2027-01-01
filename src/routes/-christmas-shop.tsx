import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { BeachShopPreview } from "@/components/BeachShopPreview";

// Keep the historical export name for the legacy route, not its purchase UI.
export function ChristmasShopPage() {
  return (
    <main className="game-page mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-black sm:text-4xl">Boutique</h1>
      <BeachShopPreview />
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="glass" asChild><Link to="/collection">Ma collection</Link></Button>
        <Button variant="glass" asChild><Link to="/">Retour aux boosters</Link></Button>
      </div>
    </main>
  );
}
