import { useState } from "react";
import { BourseZenkai } from "@/components/BourseZenkai";
import { LocalMarket } from "@/components/LocalMarket";





export function MarketPage() {
  const [view, setView] = useState<"market" | "bourse">("market");
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 max-sm:px-3 max-sm:pt-4 sm:px-6">
      <p className="game-eyebrow">MARCHÉ ZENKAI</p>
      <h1 className="mt-3 text-3xl font-black max-sm:mt-1 max-sm:text-2xl sm:text-4xl">Marché</h1>
      <div className="mt-5 grid grid-cols-2 gap-2">
        {([
          ["market", "Marché"],
          ["bourse", "Bourse Zenkai"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={
              "rounded-xl border p-3 font-bold transition " +
              (view === id
                ? "border-amber-400/60 bg-amber-400/15 text-amber-300"
                : "border-white/10 bg-surface text-muted-foreground")
            }
          >
            {label}
          </button>
        ))}
      </div>

      {view === "market"
        ? <LocalMarket />
        : <BourseZenkai />}
    </div>
  );
}
