import { lazy, Suspense, useState, type ReactElement } from "react";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const beta2 = import.meta.env.MODE === "beta2";

const PlayerProfileContent = lazy(() =>
  beta2
    ? import("./PlayerProfileContent")
    : import("./PlayerProfileContent")
);

export function PlayerProfileDialog({ trigger }: { trigger?: ReactElement } = {}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="glass" size="sm" className="shrink-0">
          <UserRound className="size-4" /> Profil
        </Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[96vw] max-w-5xl overflow-y-auto border-amber-400/30 bg-slate-950 p-3 max-sm:max-h-[88dvh] max-sm:gap-3 max-sm:rounded-2xl sm:p-6">
        <DialogHeader className="max-sm:pr-7 max-sm:text-left">
          <DialogTitle>Profil du joueur</DialogTitle>
          <DialogDescription>
            {beta2
              ? "Profil synchronisé avec ton compte Zenkai."
              : "Personnalisation locale sur cet appareil ; le pseudo définitif est partagé en ligne."}
          </DialogDescription>
        </DialogHeader>
        {open && <Suspense fallback={<p>Chargement du profil…</p>}><PlayerProfileContent onSaved={() => setOpen(false)} /></Suspense>}
      </DialogContent>
    </Dialog>
  );
}
