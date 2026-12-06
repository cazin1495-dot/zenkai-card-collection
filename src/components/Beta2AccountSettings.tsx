import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function Beta2AccountSettings() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const lock = useRef(false);

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(
    action: "password" | "logout" | "discord" | "google" | "unlink",
    identityId?: string
  ) {
    if (!session || lock.current) return;

    if (action === "password" && (
      password.length < 8 ||
      password !== confirmation
    )) {
      toast.error("Vérifie les deux mots de passe.");
      return;
    }

    lock.current = true;
    setBusy(true);

    try {
      const client = getBeta2Client();
      const current = await client.auth.getSession();

      if (
        current.error ||
        current.data.session?.user.id !== session.user.id
      ) {
        throw new Error("Session indisponible.");
      }

      if (action === "discord" || action === "google") {
        const verified = await client.auth.getUser();

        if (verified.error ||
            verified.data.user?.id !== session.user.id) {
          throw new Error("Session indisponible.");
        }

        const { error } = await client.auth.linkIdentity({
          provider: action,
          options: {
            redirectTo: window.location.origin + "/auth",
            queryParams: {
              prompt: action === "discord"
                ? "consent"
                : "select_account",
            },
          },
        });

        if (error) throw error;
        return;
      }

      if (action === "unlink") {
        const verified = await client.auth.getUser();

        if (verified.error ||
            verified.data.user?.id !== session.user.id) {
          throw new Error("Session indisponible.");
        }

        const result = await client.auth.getUserIdentities();
        if (result.error) throw result.error;

        const identities = result.data.identities;
        const identity = identities.find(
          item => item.id === identityId &&
                  item.provider === "discord"
        );

        if (!identity) {
          throw new Error("Identité Discord introuvable.");
        }

        const alternative = identities.some(
          item => item.id !== identity.id &&
            ["discord", "google"].includes(item.provider)
        );

        if (!alternative) {
          throw new Error(
            "Associe d'abord un autre moyen de connexion."
          );
        }

        if (!window.confirm(
          "As-tu vérifié que ton autre moyen de connexion " +
          "fonctionne ? Cette identité Discord ne donnera " +
          "plus accès à ce compte Zenkai. La progression " +
          "restera sur ce compte."
        )) return;

        const { error } =
          await client.auth.unlinkIdentity(identity);

        if (error) throw error;

        toast.success("Identité Discord dissociée.");

        const refreshed = await client.auth.refreshSession();
        if (refreshed.error) {
          toast.error(
            "Identité dissociée. Reconnecte-toi avec " +
            "ton autre moyen de connexion."
          );
          return;
        }

        window.location.reload();
        return;
      }

      if (action === "password") {
        const { error } = await client.auth.updateUser({
          password,
        });

        if (error) throw error;

        setPassword("");
        setConfirmation("");

        toast.success("Mot de passe modifié.");
      } else {
        const { error } = await client.auth.signOut({
          scope: "local",
        });

        if (error) throw error;

        await navigate({ to: "/auth" });
      }
    } catch (reason) {
      toast.error(
        reason instanceof Error
          ? reason.message
          : "Action impossible. Réessaie."
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border border-primary/25 p-4">
      <summary className="cursor-pointer font-bold">
        Paramètres du compte
      </summary>

      <div className="mt-4 space-y-4">
        <p className="break-all text-sm text-muted-foreground">
          {session?.user.email}
        </p>

        <section className="space-y-3 rounded-xl border border-primary/25 p-3">
          <h3 className="font-bold">Comptes associés</h3>

          <p className="text-sm text-muted-foreground">
            Retrouve ta progression sur tous tes appareils
            avec tes identités associées.
          </p>

          {(session?.user.identities ?? []).map(identity => {
            const data = identity.identity_data;
            const name =
              data?.["preferred_username"] ??
              data?.["user_name"] ??
              data?.["full_name"] ??
              data?.["name"];

            return (
              <div key={identity.id}
                className="rounded-lg border border-primary/20 p-3 space-y-2">
                <p className="font-semibold capitalize">
                  {identity.provider}
                </p>
                <p className="break-all text-sm">
                  {typeof name === "string" ? name : "Compte associé"}
                </p>

                {identity.provider === "discord" &&
                  session?.user.identities?.some(
                    other => other.id !== identity.id &&
                      ["discord", "google"].includes(other.provider)
                  ) && (
                    <Button type="button" variant="outline"
                      disabled={busy}
                      onClick={() => void run("unlink", identity.id)}>
                      Dissocier ce Discord
                    </Button>
                  )}
              </div>
            );
          })}

          <Button type="button" variant="outline"
            className="w-full" disabled={busy || !session}
            onClick={() => void run("discord")}>
            Associer un autre Discord
          </Button>

          <Button type="button" variant="outline"
            className="w-full" disabled={busy || !session}
            onClick={() => void run("google")}>
            Associer un compte Google
          </Button>

          <p className="text-xs text-muted-foreground">
            Une identité déjà utilisée par un autre compte
            Zenkai doit être dissociée de celui-ci avant
            de pouvoir être associée ici. Les collections
            ne sont pas fusionnées automatiquement.
          </p>
        </section>

        <form className="space-y-3" onSubmit={event => {
          event.preventDefault();
          void run("password");
        }}>
          <h3 className="font-semibold">
            Modifier le mot de passe
          </h3>

          <Input
            type="password"
            autoComplete="new-password"
            aria-label="Nouveau mot de passe"
            placeholder="Nouveau mot de passe"
            minLength={8}
            required
            disabled={busy}
            value={password}
            onChange={event => setPassword(event.target.value)}
          />

          <Input
            type="password"
            autoComplete="new-password"
            aria-label="Confirmer le mot de passe"
            placeholder="Confirmer le mot de passe"
            required
            disabled={busy}
            value={confirmation}
            onChange={event => setConfirmation(event.target.value)}
          />

          <Button type="submit" disabled={busy}>
            Enregistrer le mot de passe
          </Button>
        </form>

        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => run("logout")}
        >
          Se déconnecter
        </Button>
      </div>
    </details>
  );
}
