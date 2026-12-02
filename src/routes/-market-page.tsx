import { LocalMarket } from "@/components/LocalMarket";



export function MarketPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 max-sm:px-3 max-sm:pt-4 sm:px-6">
      <p className="game-eyebrow">MARCHÉ ZENKAI</p>
      <h1 className="mt-3 text-3xl font-black max-sm:mt-1 max-sm:text-2xl sm:text-4xl">Marché</h1>
      <LocalMarket />
    </div>
  );
}
