import { getPlus, getSubscriptionTier, PLUS_UPDATED } from "@/lib/subscription";
import { getSubscriptionStockCap } from "@/lib/subscription-tiers";
import { syncGuestBoosterCapacity } from "@/lib/guest-collection";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getZenkaiAuth } from "@/integrations/supabase/auth-client";
import { completeBeta2EmailCallback } from "@/integrations/supabase/auth-callback.beta2";
import { canUseLocalGuestMode, isLocalGuestMode, setLocalGuestMode } from "@/lib/auth";

type AuthState = { session: Session | null; ready: boolean; guest: boolean };
type AuthContextValue = AuthState & { enterGuestMode: () => void; leaveGuestMode: () => void };

const AuthContext = createContext<AuthContextValue>({
  session: null,
  ready: false,
  guest: false,
  enterGuestMode: () => {},
  leaveGuestMode: () => {},
});

/** Single app-wide auth listener: keeps the session in context and refreshes data on sign-in/out. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, ready: false, guest: false });
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (import.meta.env.MODE === "beta2") {
      let active = true;
      let unsubscribe = () => {};

      async function initializeBeta2() {
        try {
          const result = await completeBeta2EmailCallback();

          if (!active) return;

          if (result === "confirmed") {
            toast.success("Authentification validée.");
          } else if (result === "failed") {
            toast.error(
              "Lien invalide ou expiré. Essaie de te connecter."
            );
          }

          const auth = getZenkaiAuth();
          const { data } = auth.onAuthStateChange((event, session) => {
            if (!active) return;

            if (event === "SIGNED_OUT") queryClient.clear();

            setState({
              session,
              ready: true,
              guest: false,
            });
          });

          unsubscribe = () => data.subscription.unsubscribe();

          const { data: current, error } = await auth.getSession();
          if (error) throw error;

          if (active) {
            setState({
              session: current.session,
              ready: true,
              guest: false,
            });
          }
        } catch {
          if (active) {
            setState({
              session: null,
              ready: true,
              guest: false,
            });
            toast.error("Session Beta2 indisponible.");
          }
        }
      }

      void initializeBeta2();

      return () => {
        active = false;
        unsubscribe();
      };
    }

    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      if (search.has("error") || search.has("error_code") || hash.has("error")) {
        const description = search.get("error_description") ?? hash.get("error_description");
        toast.error(
          description
            ? `La connexion a échoué : ${description}`
            : "La connexion a échoué. Réessaie.",
        );
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
    }

    const { data } = getZenkaiAuth().onAuthStateChange((event, session) => {
      if (session) setLocalGuestMode(false);
      setState({ session, ready: true, guest: !session && isLocalGuestMode() });
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    getZenkaiAuth().getSession().then(({ data: { session } }) => {
      if (session) setLocalGuestMode(false);
      setState({ session, ready: true, guest: !session && isLocalGuestMode() });
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  useEffect(() => {
    if (import.meta.env.MODE === "beta2") return;
    if (!state.ready) return;

    const syncCapacity = () => {
      try {
        const plus = getPlus(state.session?.user.id ?? null, state.guest);
        const tier = getSubscriptionTier(plus);
        syncGuestBoosterCapacity(getSubscriptionStockCap(tier));
      } catch {
        console.error("Synchronisation du stock local impossible.");
      }
    };

    syncCapacity();
    window.addEventListener(PLUS_UPDATED, syncCapacity);
    window.addEventListener("storage", syncCapacity);

    return () => {
      window.removeEventListener(PLUS_UPDATED, syncCapacity);
      window.removeEventListener("storage", syncCapacity);
    };
  }, [state.ready, state.session?.user.id, state.guest]);

  function enterGuestMode() {
    if (state.session || !canUseLocalGuestMode()) {
      toast.error("Le mode invité local n'est pas disponible.");
      return;
    }
    setLocalGuestMode(true);
    setState((current) => ({ ...current, guest: true }));
  }

  function leaveGuestMode() {
    setLocalGuestMode(false);
    setState((current) => ({ ...current, guest: false }));
  }

  return (
    <AuthContext.Provider value={{ ...state, enterGuestMode, leaveGuestMode }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
