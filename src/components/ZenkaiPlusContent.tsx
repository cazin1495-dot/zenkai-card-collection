import { CelestialOpeningDemo } from "@/components/CelestialOpeningDemo";
import { SUBSCRIPTION_TIERS, type PaidTier, type SubscriptionTier } from "@/lib/subscription-tiers";
import { getSubscriptionTier } from "@/lib/subscription";
import { Button } from "@/components/ui/button";
import { PLUS_AVATARS, plusAvatarImage, canUseSubscriptionAvatar } from "@/lib/subscription";
import type { Card } from "@/lib/cards";
import type { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
type Props = {
  state: ReturnType<typeof useZenkaiPlus>["state"];
  error: boolean;
  connected: boolean;
  guest: boolean;
  cards: readonly Card[];
  update: (value: { active?: boolean; avatar?: string; tier?: SubscriptionTier }) => void;
};
export default function ZenkaiPlusContent({ connected, guest, cards, update, state, error }: Props) {
  return <>
        <div className="grid gap-3 max-sm:gap-2 md:grid-cols-3">
          {(Object.keys(SUBSCRIPTION_TIERS) as PaidTier[]).map(tier => {
            const offer = SUBSCRIPTION_TIERS[tier];
            const selected = getSubscriptionTier(state) === tier;
            const color = {
              plus: "border-sky-400/50 text-sky-400",
              premium: "border-violet-400/50 text-violet-400",
              ultimate: "border-amber-400/50 text-amber-400",
            }[tier];
            return (
              <div key={tier} className={`flex min-w-0 flex-col gap-3 rounded-2xl border bg-black/20 p-4 max-sm:gap-2 max-sm:p-3 ${color}`}>
                <div className="flex flex-col gap-3 max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:justify-between max-sm:gap-1">
                  <h3 className="text-lg font-black">{offer.name}</h3>
                  <p className="text-2xl font-black max-sm:text-xl">{(offer.priceCents / 100).toFixed(2).replace(".", ",")} € <span className="text-xs">/ mois</span></p>
                </div>
                <ul className="flex-1 space-y-3 text-sm text-foreground max-sm:grid max-sm:grid-cols-2 max-sm:gap-2 max-sm:space-y-0 max-sm:text-xs">
                  <li>{offer.stock} boosters en stock</li>
                  <li>{offer.welcomeZen} Zen de bienvenue (invité)</li>
                  <li>+{offer.recyclePercent} % de Zen au recyclage</li>
                  <li>{offer.avatarCount} avatars exclusifs</li>
                  <li>Badge {tier === "plus" ? "bleu" : tier === "premium" ? "violet" : "doré animé"}</li>
                  {tier !== "plus" && (
                    <>
                      <li>Titres exclusifs</li>
                      <li>Bannières de profil exclusives</li>
                    </>
                  )}
                  {tier === "ultimate" && (
                    <>
                      <li>Bannières animées</li>
                      <li>Couleur du pseudo personnalisable</li>
                      <li className="font-bold text-amber-300 max-sm:col-span-2">✦ Animation Éveil Céleste</li>
                    </>
                  )}
                </ul>
                <Button variant="glass" className="max-sm:min-h-11 max-sm:w-full max-sm:whitespace-normal"
                  disabled={(!connected && !guest) || !state || error || selected}
                  onClick={() => update({ tier })}>
                  {selected ? "Abonnement actif" : `Activer ${offer.name} (Mode Test)`}
                </Button>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Mode test gratuit. Avantages locaux uniquement. Aucun paiement réel.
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
        {state?.active && (
          <Button variant="outline" className="max-sm:min-h-11 max-sm:w-full" disabled={error}
            onClick={() => update({ tier: "free" })}>
            Désactiver {SUBSCRIPTION_TIERS[getSubscriptionTier(state) as PaidTier].name}
          </Button>
        )}
        <div>
          <h3 className="mb-3 text-sm font-bold">Avatars exclusifs Zenkai</h3>
          <div className="grid grid-cols-3 gap-3 max-sm:gap-2 sm:grid-cols-5">
            {PLUS_AVATARS.map((avatar, index) => (
              <button
                key={avatar.id}
                type="button"
                disabled={error || !canUseSubscriptionAvatar(avatar.id, getSubscriptionTier(state))}
                onClick={() => update({ avatar: avatar.id })}
                aria-pressed={state?.avatar === avatar.id && canUseSubscriptionAvatar(avatar.id, getSubscriptionTier(state))}
                className="min-w-0 rounded-xl border border-border p-2 text-center disabled:opacity-50 aria-pressed:border-primary max-sm:p-1.5"
              >
                {plusAvatarImage(avatar.id, cards) ? (
                  <img loading="lazy" decoding="async" src={plusAvatarImage(avatar.id, cards)} alt="" className="aspect-square w-full rounded-lg object-cover" />
                ) : (
                  <span className="grid aspect-square w-full place-items-center rounded-lg bg-muted text-xs text-muted-foreground">Portrait indisponible</span>
                )}
                <span className="mt-1 block break-words text-xs max-sm:text-[10px]">{avatar.name}</span>
                <span className={`mt-1 block text-[10px] font-bold ${index < 5 ? "text-sky-400" : index < 10 ? "text-violet-400" : "text-amber-400"}`}>
                  {!canUseSubscriptionAvatar(avatar.id, getSubscriptionTier(state)) && "🔒 "}
                  {index < 5 ? "PLUS" : index < 10 ? "PREMIUM" : "ULTIMATE"}
                </span>
              </button>
            ))}
          </div>
        </div>
        <CelestialOpeningDemo />
  </>;
}
