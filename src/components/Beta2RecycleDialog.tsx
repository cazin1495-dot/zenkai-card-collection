import { playZenkaiSound } from "@/lib/sfx";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
const RARITIES = ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as const;
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { RARITY } from "@/lib/cards";
import {
  recycleBeta2Selection,
  type Beta2RecycleQuote,
} from "@/lib/recycling.beta2";

export function Beta2RecycleDialog({
  quote,
  userId,
  onClose,
}: {
  quote: Beta2RecycleQuote;
  userId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>(() => quote.groups.filter(group => ["commune", "non_commune", "rare", "epique"].includes(group.rarity)).map(group => group.rarity));

  const groups = quote.groups.filter(
    group => selected.includes(group.rarity)
  );

  const ids = groups.flatMap(
    group => group.copies.map(copy => copy.copy_id)
  );

  const total = groups.reduce(
    (sum, group) => sum + group.gain, 0
  );

  async function submit() {
    if (lock.current || !ids.length) return;

    if (!window.confirm(
      `Recycler ${ids.length} doublons pour ${total} Zen ?`
    )) return;

    lock.current = true;
    setBusy(true);

    try {
      const current = await getBeta2Client().auth.getSession();
      if (current.error || current.data.session?.user.id !== userId) throw new Error("Session indisponible");
      await recycleBeta2Selection(quote, ids);
        playZenkaiSound("coin");

      toast.success(
        `${ids.length} doublons recyclés. +${total} Zen.`
      );

      onClose();
    } catch {
      setSelected([]);

      toast.error(
        "Recyclage non confirmé. Vérifie ta collection et ton solde."
      );
    } finally {
      try { await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["collection", userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["game", userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["profile", userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["beta2-recycle-quote", userId],
        }),
        ...["beta2-missions", "beta2-albums", "beta2-notifications"].map(key => queryClient.invalidateQueries({queryKey:[key,userId]})),
      ]); }
      finally { lock.current = false; setBusy(false); }
    }
  }

  return (
    <Dialog open onOpenChange={open => {
      if (!open && !busy) onClose();
    }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-primary/40 bg-surface">
        <DialogHeader>
          <DialogTitle>Recycler les doublons</DialogTitle>
          <DialogDescription>
            Seules les copies autorisées par le serveur
            peuvent être recyclées.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {RARITIES.map(rarity => {
            const group = quote.groups.find(item => item.rarity === rarity);
            const count = group?.count ?? 0;
            return <button key={rarity} type="button" disabled={busy || !count}
              aria-pressed={selected.includes(rarity) && count > 0}
              onClick={() => setSelected(previous => previous.includes(rarity) ? previous.filter(id => id !== rarity) : [...previous, rarity])}
              className={cn("rounded-xl border bg-background p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50", selected.includes(rarity) && count ? "border-primary bg-primary/10" : "border-border")}>
              <span className={cn("block text-sm font-bold", RARITY[rarity].text)}>{RARITY[rarity].label}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{count ? `×${count}` : "aucun"}</span>
              <span className="mt-1 block text-sm font-semibold text-primary">+{(group?.gain ?? 0).toLocaleString("fr-FR")} Zen</span>
            </button>;
          })}
        </div>
        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="glass" disabled={busy} onClick={onClose}>Annuler</Button>

        <Button
          variant="hero"
          disabled={busy || !ids.length}
          onClick={submit}
        >
          {busy ? "Recyclage en cours…" :
            `Recycler ${ids.length} doublons · +${total} Zen`}
        </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
