import { renaissancePreviewEnabled } from "@/lib/renaissance-preview";
import { SecretQuestEffects } from "@/components/SecretQuestEffects";
import { SiteHeader } from "@/components/SiteHeader";
import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export const beta2PrivatePreview =
  import.meta.env.DEV &&
  import.meta.env["VITE_BETA2_PRIVATE_PREVIEW"] === "1";

export const beta2GameEnabled = beta2PrivatePreview || (
  !import.meta.env.DEV && import.meta.env["VITE_BETA2_PUBLIC_RELEASE"] === "1"
);

export const beta2PreviewPaths = new Set([
  "/auth",
  "/",
  "/collection",
  "/eveil",
  "/echanges",
  "/friends",
  "/market",
  "/boutique",
  ...(renaissancePreviewEnabled ? ["/renaissance"] : []),
]);

export function Beta2Preview({
  children,
}: {
  children: ReactNode;
}) {
  const { session, ready } = useAuth();

  const pathname = useRouterState({
    select: state => state.location.pathname,
  });

  if (!beta2GameEnabled) {
    return pathname === "/auth" ? <>{children}</> : null;
  }

  if (pathname === "/auth") {
    return <>
      {ready && session &&
        <SiteHeader key={session.user.id} />}
      {ready && session && (() => {
        const discord = session.user.identities?.find(
          identity => identity.provider === "discord"
        );
        if (!discord) return null;
        const data = discord.identity_data;
        const name = data?.["preferred_username"]
          ?? data?.["user_name"] ?? data?.["full_name"] ?? data?.["name"];
        return (
          <div className="mx-auto mt-4 max-w-lg rounded-xl border border-violet-400/30 bg-violet-950/30 p-3 text-center text-sm">
            <p className="font-bold text-violet-200">
              Discord connecté : {typeof name === "string" ? name : "Compte Discord"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Compte Zenkai : {session.user.id.slice(-8)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Utilise la même identité Discord sur tous tes appareils.
            </p>
          </div>
        );
      })()}
      {children}
    </>;
  }

  if (!ready) {
    return <p className="p-8 text-center">
      Vérification de la connexion…
    </p>;
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-2xl font-black text-primary">
          Zenkai Beta2
        </h1>
        <p>Connecte-toi pour accéder à ton compte.</p>

        <Button variant="hero" asChild>
          <Link to="/auth">Se connecter</Link>
        </Button>
      </div>
    );
  }

  if (!beta2PreviewPaths.has(pathname)) {
    return null;
  }

  return (
    <div key={session.user.id}>
      <SiteHeader />
      <div className="border-b border-amber-400/30 bg-violet-950/60 px-3 py-2 text-center text-xs font-bold text-amber-200 sm:text-sm">
        ✦ ZENKAI BÊTA 2 · PROLONGÉE JUSQU'AU 31 MAI 2027 INCLUS ✦
      </div>
      <SecretQuestEffects />

      <main className="min-w-0 overflow-x-clip pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </main>
    </div>
  );
}
