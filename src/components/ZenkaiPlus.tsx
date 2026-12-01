import { lazy, Suspense, useState } from "react";
import { Crown, Zap } from "lucide-react";
import { toast } from "sonner";
import { notifyGameSuccess } from "@/lib/game-notify";
import { notificationScope } from "@/lib/notifications";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { setPlus } from "@/lib/subscription";
import type { Card } from "@/lib/cards";

const ZenkaiPlusContent = lazy(() => import("./ZenkaiPlusContent"));

export function PlusBadge() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/50 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-black text-amber-400">
      <Crown className="size-3" /> ZENKAI+
    </span>
  );
}

export function PlusAvatar({
  image,
  name,
  active,
}: {
  image?: string | null | undefined;
  name: string;
  active: boolean;
}) {
  return (
    <span
      className={`relative inline-flex size-10 shrink-0 rounded-full ${active ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-violet-700 shadow-[0_0_15px_rgba(251,191,36,0.55)]" : ""}`}
    >
      {image ? (
        <img loading="lazy" decoding="async" src={image} alt={name} className="size-full rounded-full object-cover" />
      ) : (
        <Zap className="size-full rounded-full bg-surface p-2 text-primary" />
      )}
      {active && (
        <Crown
          aria-label="Zenkai+"
          className="absolute -right-1 -top-1 size-4 rounded-full bg-background text-amber-400"
        />
      )}
    </span>
  );
}

export function ZenkaiPlus({ cards = [] }: { cards?: readonly Card[] }) {
  const { session, guest } = useAuth();
  const { state, error } = useZenkaiPlus();
  const [open, setOpen] = useState(false);
  const userId = session?.user.id ?? null;

  function update(update: { active?: boolean; avatar?: string }) {
    try {
      const welcome = setPlus(userId, guest, update);
      if (update.active !== undefined) {
        notifyGameSuccess(notificationScope(session?.user.id ?? null, guest), "plus",
          welcome > 0
            ? `Zenkai+ test activé · +${welcome} Zen invités.`
            : `Zenkai+ test ${update.active ? "activé" : "désactivé"}.`,
        );
      }
    } catch (reason) {
      toast.error(
        `Zenkai+ indisponible : ${reason instanceof Error ? reason.message : "erreur inconnue"}`,
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="glass"
          className="h-auto shrink-0 rounded-full border-amber-400/60 px-3 py-2 text-xs font-bold text-amber-400"
        >
          <Crown className="size-4" /> Zenkai+
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-primary/40 bg-surface">
        <DialogHeader>
          <DialogTitle className="text-xl text-primary">Zenkai+</DialogTitle>
          <DialogDescription>
            3,99 € / mois · sans engagement. Offre indicative : mode test gratuit, sans paiement ni
            abonnement réel.
          </DialogDescription>
        </DialogHeader>
        {open && <Suspense fallback={<p>Chargement de Zenkai+…</p>}>
          <ZenkaiPlusContent connected={!!session} guest={guest} cards={cards} update={update} state={state} error={error} />
        </Suspense>}
      </DialogContent>
    </Dialog>
  );
}
