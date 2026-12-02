import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { BoosterPack, PACK_TEAR_DURATION_MS } from "@/components/BoosterPack";
import { Button } from "@/components/ui/button";

export function CelestialOpeningDemo() {
  const [phase, setPhase] = useState<
    "idle" | "opening" | "tearing" | "done"
  >("idle");

  useEffect(() => {
    if (phase !== "tearing") return;
    const timer = window.setTimeout(() => setPhase("done"), PACK_TEAR_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <section className="overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-violet-950/60 via-black/40 to-amber-950/40 p-4 text-center max-sm:p-3">
      <Sparkles className="mx-auto mb-2 size-8 text-amber-300 max-sm:size-6" />
      <h3 className="text-xl font-black text-amber-300 max-sm:text-lg">
        ÉVEIL CÉLESTE
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Animation exclusive Zenkai Ultimate
      </p>

      {(phase === "opening" || phase === "tearing") && (
        <div className="flex min-h-[440px] items-center justify-center max-sm:min-h-[420px]">
          <BoosterPack
            ultimate
            state={phase}
            category="ZENKAI"
            onTear={() => setPhase("tearing")}
          />
        </div>
      )}

      {phase === "opening" && (
        <p className="text-sm text-amber-200">
          Clique ou glisse sur le booster pour le déchirer.
        </p>
      )}

      {phase === "done" && (
        <p role="status" className="my-6 font-bold text-amber-300">
          Éveil Céleste terminé !
        </p>
      )}

      {(phase === "idle" || phase === "done") && (
        <Button
          type="button"
          variant="hero"
          className="mt-4 max-sm:min-h-11 max-sm:w-full"
          onClick={() => setPhase("opening")}
        >
          {phase === "done"
            ? "Rejouer Éveil Céleste"
            : "Tester gratuitement"}
        </Button>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        Démonstration gratuite · Aucun booster ni Zen consommé.
        Aucune carte distribuée.
      </p>
    </section>
  );
}
