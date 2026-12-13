import { Eye, EyeOff } from "lucide-react";
import type { ComponentProps } from "react";
import { beta2GameEnabled } from "@/components/Beta2Preview";
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { getZenkaiAuth } from "@/integrations/supabase/auth-client";
import { lovable } from "@/integrations/lovable/index";
import { canUseLocalGuestMode, signInWithGoogle } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  signInBeta2OAuth,
  requestBeta2PasswordReset,
  updateBeta2Password,
} from "@/integrations/supabase/auth-actions.beta2";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Connexion — Zenkai" },
      { name: "description", content: "Connecte-toi ou crée ton compte Zenkai pour garder ta collection de cartes." },
      { property: "og:title", content: "Connexion — Zenkai" },
      { property: "og:description", content: "Connecte-toi ou crée ton compte Zenkai pour garder ta collection de cartes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn(props.className, "pr-12")} />
      <button type="button" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setVisible(v => !v)}>
        {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
  );
}

function AuthPage() {
  const beta2 = import.meta.env.MODE === "beta2";
  const { session, ready, enterGuestMode } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (session && !beta2) navigate({ to: "/", replace: true });
  }, [session, navigate, beta2]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      if (mode === "signin") {
        const { error } = await getZenkaiAuth()
          .signInWithPassword({ email: email.trim(), password });

        if (error) toast.error("E-mail ou mot de passe incorrect.");
      } else {
        const { data, error } = await getZenkaiAuth().signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: beta2
              ? window.location.origin + "/auth"
              : window.location.origin,
            data: { username: username.trim() },
          },
        });

        if (error) toast.error(
          beta2 ? "Inscription impossible. Vérifie les informations." : error.message
        );
        else if (!data.session) setSent(true);
      }
    } catch {
      toast.error("Service indisponible. Réessaie.");
    } finally {
      setLoading(false);
    }
  }

  async function socialBeta2(provider: "google" | "discord") {
    if (!beta2 || loading) return;
    setLoading(true);

    try {
      const { error } = await signInBeta2OAuth(provider);
      if (error) throw error;
    } catch {
      toast.error("Connexion impossible avec " + provider + ".");
    } finally {
      setLoading(false);
    }
  }

  async function forgotPassword() {
    if (!beta2 || loading) return;

    if (!email.trim()) {
      toast.error("Renseigne ton adresse e-mail.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await requestBeta2PasswordReset(email.trim());
      if (error) throw error;
      toast.success(
        "Si un compte correspond à cette adresse, un lien pourra être envoyé."
      );
    } catch {
      toast.error("Service indisponible. Réessaie.");
    } finally {
      setLoading(false);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (!beta2 || !session || loading) return;

    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      toast.error("Vérifie les deux mots de passe.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await updateBeta2Password(newPassword);
      if (error) throw error;

      setNewPassword("");
      setConfirmPassword("");
      toast.success("Mot de passe enregistré.");
    } catch {
      toast.error("Modification impossible. Réessaie.");
    } finally {
      setLoading(false);
    }
  }

  async function social(provider: "google" | "lovable") {
    if (beta2) return;
    setLoading(true);
    try {
      if (provider === "google") {
        const { error } = await signInWithGoogle();
        if (error) throw error;
        return;
      }

      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `La connexion a échoué : ${error.message}`
          : "La connexion a échoué. Réessaie.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (beta2 && !ready) {
    return <p className="p-6 text-center">Vérification de la session…</p>;
  }

  if (beta2 && session) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-14">
        <h1 className="text-2xl font-black">ZENKAI BETA2</h1>
        <p>Compte connecté avec succès.</p>
        {beta2GameEnabled && <Button variant="hero" onClick={() => navigate({to:"/"})}>Accéder à Zenkai</Button>}



        <details className="rounded-xl border border-border p-3">
          <summary className="cursor-pointer text-sm">
            Définir ou modifier mon mot de passe
          </summary>
          <form onSubmit={changePassword} className="mt-4 grid gap-3">
          <Label htmlFor="new-password">Nouveau mot de passe</Label>
          <PasswordInput id="new-password" type="password"
            autoComplete="new-password"
            required minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)} />
          <Label htmlFor="confirm-password">Confirmation</Label>
          <PasswordInput id="confirm-password" type="password"
            autoComplete="new-password"
            required minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)} />
          <Button type="submit" disabled={loading}>
            Enregistrer le mot de passe
          </Button>
        </form>
        </details>
        <p className="text-sm text-muted-foreground">
          {beta2GameEnabled ? "Tes données sont synchronisées avec ton compte." : "Le jeu est en cours de validation."}
        </p>
        <Button
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              const { error } = await getZenkaiAuth().signOut({
                scope: "local",
              });
              if (error) throw error;
            } catch {
              toast.error("Déconnexion impossible. Réessaie.");
            } finally {
              setLoading(false);
            }
          }}
        >
          Se déconnecter
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14">
      <div className="rounded-3xl border border-border bg-surface/70 p-6 shadow-glow backdrop-blur sm:p-8">
        <h1 className="text-2xl font-black">{mode === "signin" ? "Bon retour !" : "Rejoins Zenkai"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "signin" ? "Connecte-toi pour ouvrir tes boosters." : "Crée ton compte et commence ta collection."}
        </p>

        {sent ? (
          <div className="mt-6 rounded-xl border border-border bg-background/60 p-4 text-sm">
            Vérifie ta boîte mail : clique sur le lien reçu pour confirmer ton compte, puis reviens ici.
          </div>
        ) : (
          <>
            {beta2 && (
              <div className="mt-6 grid gap-2">
                <Button type="button" variant="glass"
                  disabled={loading}
                  onClick={() => socialBeta2("google")}>
                  <GoogleLogo /> Continuer avec Google
                </Button>
                <Button type="button" variant="glass"
                  disabled={loading}
                  onClick={() => socialBeta2("discord")}>
                  Continuer avec Discord
                </Button>
              </div>
            )}

            {!beta2 && <>
            <div className="mt-6 grid gap-2">
              <Button type="button" variant="glass" disabled={false} onClick={() => social("google")}>
                <GoogleLogo /> Continuer avec Google
              </Button>
              <Button type="button" variant="glass" disabled={loading} onClick={() => social("lovable")}>
                <LovableMark /> Continuer avec Lovable
              </Button>
              {canUseLocalGuestMode() && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={loading}
                  onClick={() => {
                    enterGuestMode();
                    navigate({ to: "/", replace: true });
                  }}
                >
                  Continuer en Invité (local)
                </Button>
              )}
            </div>
            {canUseLocalGuestMode() && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Mode de test : les tirages sont simulés et ne sont pas sauvegardés.
              </p>
            )}

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
            </div>

            </>}

            <form onSubmit={onSubmit} className="grid gap-4">
              {mode === "signup" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="username">Pseudo</Label>
                  <Input id="username" required maxLength={beta2 ? 30 : 24} value={username} onChange={(e) => setUsername(e.target.value)} />
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="password">Mot de passe</Label>
                <PasswordInput id="password" type="password" required minLength={beta2 && mode === "signup" ? 8 : 6} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" variant="hero" size="lg" className="rounded-full" disabled={loading}>
                {mode === "signin" ? "Se connecter" : "Créer mon compte"}
              </Button>
              {beta2 && mode === "signin" && (
                <button type="button"
                  disabled={loading}
                  className="text-sm text-primary hover:underline"
                  onClick={forgotPassword}>
                  Mot de passe oublié ?
                </button>
              )}
            </form>
          </>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "signin" ? "Pas encore de compte ?" : "Déjà inscrit ?"}{" "}
          <button
            type="button"
            className={cn("font-semibold text-primary hover:underline")}
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setSent(false);
            }}
          >
            {mode === "signin" ? "Créer un compte" : "Se connecter"}
          </button>
        </p>
      </div>
    </div>
  );
}
