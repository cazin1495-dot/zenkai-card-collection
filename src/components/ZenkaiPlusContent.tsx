import { Button } from "@/components/ui/button";
import { PLUS_AVATARS, plusAvatarImage } from "@/lib/subscription";
import type { Card } from "@/lib/cards";
import type { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
type Props = {
  state: ReturnType<typeof useZenkaiPlus>["state"];
  error: boolean;
  connected: boolean;
  guest: boolean;
  cards: readonly Card[];
  update: (value: { active?: boolean; avatar?: string }) => void;
};
export default function ZenkaiPlusContent({ connected, guest, cards, update, state, error }: Props) {
  return <>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>Stock de 20 boosters : indisponible dans cette démonstration.</li>
          <li>+300 Zen à la première activation : uniquement pour la collection invitée locale.</li>
          <li>+20 % de Zen au recyclage de la collection locale.</li>
          <li>Badge, cadre et avatars exclusifs : visibles uniquement sur cet appareil.</li>
        </ul>
        <p className="text-xs text-muted-foreground">
          Aucun effet sur le compte connecté, le stock serveur, la régénération ou la pity.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            État Zenkai+ indisponible : vérifie le stockage local.
          </p>
        )}
        {!connected && !guest && (
          <p className="text-sm text-muted-foreground">
            Connecte-toi ou utilise le mode invité pour tester.
          </p>
        )}
        <Button
          variant="hero"
          disabled={(!connected && !guest) || !state || error}
          onClick={() => update({ active: !state?.active })}
        >
          {state?.active ? "Désactiver Zenkai+" : "Activer Zenkai+ (Mode Test)"}
        </Button>
        <div>
          <h3 className="mb-3 text-sm font-bold">Avatars exclusifs Zenkai+</h3>
          <div className="grid grid-cols-3 gap-3">
            {PLUS_AVATARS.map((avatar) => (
              <button
                key={avatar.id}
                type="button"
                disabled={!state?.active || error}
                onClick={() => update({ avatar: avatar.id })}
                aria-pressed={state?.avatar === avatar.id}
                className="rounded-xl border border-border p-2 text-center disabled:opacity-50 aria-pressed:border-primary"
              >
                {plusAvatarImage(avatar.id, cards) ? (
                  <img loading="lazy" decoding="async" src={plusAvatarImage(avatar.id, cards)} alt="" className="aspect-square w-full rounded-lg object-cover" />
                ) : (
                  <span className="grid aspect-square w-full place-items-center rounded-lg bg-muted text-xs text-muted-foreground">Portrait indisponible</span>
                )}
                <span className="mt-1 block text-xs">{avatar.name}</span>
              </button>
            ))}
          </div>
        </div>
  </>;
}
