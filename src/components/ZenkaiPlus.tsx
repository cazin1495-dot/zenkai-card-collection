import { SUBSCRIPTION_TIERS, type SubscriptionTier } from "@/lib/subscription-tiers";
import { lazy, Suspense, useState } from "react";
import { Crown, Zap, Shield, Gem } from "lucide-react";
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

export function PlusBadge({ tier = "plus" }: { tier?: SubscriptionTier }) {
  if (tier === "free") return null;

  const styles = {
    plus: "border-sky-400/50 bg-sky-400/10 text-sky-400",
    premium: "border-violet-400/50 bg-violet-400/10 text-violet-400",
    ultimate: "border-amber-400/60 bg-amber-400/10 text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.5)] motion-safe:animate-pulse",
  };

  const Icon = tier === "ultimate" ? Crown : tier === "premium" ? Gem : Shield;
  const label = tier === "plus" ? "ZENKAI+" : tier.toUpperCase();

  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-black ${styles[tier]}`}>
      <Icon className="size-3" /> {label}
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

  function update(update: { active?: boolean; avatar?: string; tier?: SubscriptionTier }) {
    try {
      const welcome = setPlus(userId, guest, update);
      if (update.tier !== undefined) {
        const label = update.tier === "free"
          ? "Abonnement désactivé"
          : `${SUBSCRIPTION_TIERS[update.tier].name} activé`;
        notifyGameSuccess(notificationScope(userId, guest), "plus",
          welcome > 0 ? `${label} · +${welcome} Zen invités.` : label
        );
      } else if (update.active !== undefined) {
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl rounded-2xl border-primary/40 bg-surface max-sm:max-h-[88dvh] max-sm:w-[96vw] max-sm:gap-3 max-sm:p-3">
        <DialogHeader className="max-sm:pr-7 max-sm:text-left">
          <DialogTitle className="text-xl text-primary">Zenkai+</DialogTitle>
          <DialogDescription>
            Choisis ton palier et personnalise ton expérience Zenkai.
            Mode test gratuit, sans paiement ni abonnement réel.
          </DialogDescription>
        </DialogHeader>
        {open && <Suspense fallback={<p>Chargement de Zenkai+…</p>}>
          <ZenkaiPlusContent connected={!!session} guest={guest} cards={cards} update={update} state={state} error={error} />
        </Suspense>}
      </DialogContent>
    </Dialog>
  );
}
