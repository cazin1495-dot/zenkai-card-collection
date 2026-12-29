import { renaissancePreviewEnabled } from "@/lib/renaissance-preview";
import { Flame } from "lucide-react";
import { SoundSettings } from "@/components/SoundSettings";
import { unlockZenkaiAudio, playZenkaiSound } from "@/lib/sfx";
import { CompactProfileAvatar } from "@/components/CompactProfileAvatar";
import { profileSettingsQuery } from "@/lib/profile-settings.beta2";
import { renaissanceProfileLevelQuery, resolveRenaissanceAppearanceLevel } from "@/lib/renaissance-profile-level.beta2";
import { PROFILE_COSMETICS } from "@/lib/profile-cosmetics";
import { useBeta2Missions } from "@/hooks/use-beta2-missions";
import { useProfileAvatar } from "@/hooks/use-profile-avatar";
import { useSubscriptionUsernameColor } from "@/hooks/use-subscription-username-color";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LogOut, Zap, Coins, Package, Layers, Sparkles, Repeat2, ShoppingBag, Store, Users, Menu, UserRound, ChevronDown, ScrollText, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { getZenkaiAuth } from "@/integrations/supabase/auth-client";
import { signInWithGoogle } from "@/lib/auth";
import { cardsQuery, profileQuery } from "@/lib/queries";
import { gameQuery } from "@/lib/game";
import { boosterStock } from "@/lib/cards";
import { getGuestBalance } from "@/lib/guest-collection";
import { useZenkaiPlus } from "@/hooks/use-zenkai-plus";
import { PlusAvatar, PlusBadge, ZenkaiPlus } from "@/components/ZenkaiPlus";
import { plusAvatarImage, getSubscriptionTier, canUseSubscriptionAvatar } from "@/lib/subscription";
import { useMissionData } from "@/components/MissionsPanel";
import { LocalLevel } from "@/components/LocalLevel";
import { PlayerProfileDialog } from "@/components/PlayerProfile";
import { availableQuestCount } from "@/lib/quests";
import { usePlayerProfileUsername } from "@/hooks/use-player-profile-username";
import { NotificationBell } from "@/components/NotificationBell";
import { NOTIFICATION_NAVIGATION_EVENT } from "@/lib/notifications";
import { notificationScope } from "@/lib/notifications";
import { notifyGameSuccess } from "@/lib/game-notify";

const tabs = [
  { to: "/", label: "Boosters", icon: Layers },
  { to: "/collection", label: "Ma Collection", icon: Package },
  { to: "/eveil", label: "Missions", icon: Sparkles },
  { to: "/echanges", label: "Échanges", icon: Repeat2 },
  { to: "/boutique", label: "Boutique", icon: ShoppingBag },
  { to: "/market", label: "Marché", icon: Store },
  { to: "/friends", label: "Amis", icon: Users },
] as const;

const beta2 = import.meta.env.MODE === "beta2";

function useLegacyMissionCount() {
  const missions = useMissionData(null);
  return missions.ready +
    (missions.daily && !missions.daily.claimed ? 1 : 0);
}

function useOnlineMissionCount() {
  const { session } = useAuth();

  const missions = useBeta2Missions(session?.user.id ?? "", !!session, true);

  if (missions.isError || !missions.data) return 0;

  return missions.data.ready +
    (missions.data.login["claimed"] === false ? 1 : 0);
}

const useHeaderMissionCount = beta2
  ? useOnlineMissionCount
  : useLegacyMissionCount;

export function SiteHeader() {
  const { session, guest, leaveGuestMode } = useAuth();
  const notificationsScope = notificationScope(session?.user.id ?? null, guest);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useQuery({ ...profileQuery(session?.user.id ?? ""), enabled: !!session && !beta2 });
  const cards = useQuery(cardsQuery);
  const game = useQuery({
    ...gameQuery(session?.user.id ?? ""),
    enabled: !!session,
    refetchInterval: beta2 ? 120000 : false,
  });
  const audioLevel = useRef<{ userId: string; level: number } | null>(null);
  useEffect(() => {
    const userId = session?.user.id;
    if (!beta2 || !userId) { audioLevel.current = null; return; }
    if (game.isError || !game.data) return;
    const level = game.data.level;
    const previous = audioLevel.current;
    if (!previous || previous.userId !== userId) {
      audioLevel.current = { userId, level };
      return;
    }
    if (level > previous.level) {
      audioLevel.current = { userId, level };
      playZenkaiSound("level");
    }
  }, [session?.user.id, game.data, game.isError]);
  const plus = useZenkaiPlus();
  const usernameColor = useSubscriptionUsernameColor();
  const readyMissions = useHeaderMissionCount();
  const [now, setNow] = useState<number | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [localZen, setGuestZen] = useState<number | null>(null);
  const [localZenError, setGuestZenError] = useState(false);
  const guestZen = beta2
    ? game.isError ? null : game.data?.coins ?? null
    : localZen;

  const guestZenError = beta2
    ? game.isError
    : localZenError;

  const usernameStatus = usePlayerProfileUsername();
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const desktopPlusMenu = useRef<HTMLDetailsElement>(null);
  const desktopProfileMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    document.addEventListener("pointerdown", unlockZenkaiAudio, true);
    document.addEventListener("keydown", unlockZenkaiAudio, true);
    return () => {
      document.removeEventListener("pointerdown", unlockZenkaiAudio, true);
      document.removeEventListener("keydown", unlockZenkaiAudio, true);
    };
  }, []);

  function closeDesktopPlusMenu() {
    if (desktopPlusMenu.current) desktopPlusMenu.current.open = false;
  }

  useEffect(() => {
    const menus = () => [
      desktopPlusMenu.current,
      desktopProfileMenu.current,
    ];

    const closeOutside = (event: PointerEvent) => {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (!(event.target instanceof Node)) return;
      for (const menu of menus()) {
        if (menu?.open && !menu.contains(event.target)) menu.open = false;
      }
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      for (const menu of menus()) {
        if (menu?.open) {
          menu.open = false;
          menu.querySelector("summary")?.focus();
        }
      }
    };

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
  const closeMobileMenu = () => { if (mobileMenu.current) mobileMenu.current.open = false; };
  useEffect(() => { setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    if (beta2) return;

    const celebrate = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const { from, to } = event.detail;
      for (let level = from + 1; level <= to; level++) {
        notifyGameSuccess(notificationsScope, "progression", `Niveau ${level} atteint ! +100 Zen offerts ★`);
      }
    };
    window.addEventListener("zenkai:level-up", celebrate);
    return () => window.removeEventListener("zenkai:level-up", celebrate);
  }, [notificationsScope]);
  useEffect(() => {
    if (beta2) return;

    const refresh = () => {
      try {
        setGuestZen(getGuestBalance());
        setGuestZenError(false);
      } catch {
        setGuestZen(null);
        setGuestZenError(true);
      }
    };
    refresh();
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("zenkai:zen-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("zenkai:zen-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const stock = beta2
    ? game.isError ? null : game.data?.boosters_stored ?? null
    : profile.data && now !== null
      ? boosterStock(profile.data.boosters_stored, profile.data.stock_updated_at, now).count
      : null;
  const profileAvatar = useProfileAvatar(cards.data);
  // Shares the existing profile-settings cache with useProfileAvatar and the editor.
  const avatarSettings = useQuery({
    ...profileSettingsQuery(session?.user.id ?? ""),
    enabled: beta2 && !!session,
  });
  const savedAvatarSettings = beta2 && session && !avatarSettings.isError ? avatarSettings.data : undefined;
  const actualAvatarLevel = game.isError ? null : game.data?.level ?? null;
  // No new periodic query: only verify a saved level-gated frame whose
  // requirement is above the currently displayed level.
  const needsAppearanceLevel = actualAvatarLevel !== null && PROFILE_COSMETICS.some(item =>
    item.category === "frame" && item.id === savedAvatarSettings?.equippedCosmetics.frame && item.level > actualAvatarLevel);
  const avatarAppearance = useQuery({
    ...renaissanceProfileLevelQuery(session?.user.id ?? ""),
    enabled: beta2 && !!session && needsAppearanceLevel,
  });
  const avatarAppearanceLevel = (avatarAppearance.isError
    ? null : resolveRenaissanceAppearanceLevel(actualAvatarLevel, avatarAppearance.data)) ?? actualAvatarLevel ?? 0;
  const avatar = profileAvatar ?? cards.data?.find(card => card.id === "al-246")?.image_url;
  const plusActive = !beta2 && plus.state?.active === true && !plus.error;
  const plusAvatar = plusAvatarImage(canUseSubscriptionAvatar(plus.state?.avatar, getSubscriptionTier(plus.state)) ? plus.state?.avatar : null, cards.data ?? []);
  const playerName = usernameStatus.username ??
    (beta2 ? game.data?.username : undefined) ??
    (usernameStatus.isError ? "Pseudo indisponible" : "Choisir un pseudo");
  async function signInGoogle() {
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) toast.error(`Connexion Google impossible : ${error.message}`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `Connexion Google impossible : ${error.message}`
          : "Connexion Google impossible. Réessaie.",
      );
    } finally {
      setGoogleLoading(false);
    }
  }
  async function signOut() {
    if (beta2) {
      const { error } = await getZenkaiAuth().signOut({
        scope: "local",
      });

      if (error) {
        toast.error("Deconnexion impossible.");
        return;
      }

      await queryClient.cancelQueries();
      queryClient.clear();
      await navigate({ to: "/auth", replace: true });
      return;
    }

    await queryClient.cancelQueries(); queryClient.clear(); await getZenkaiAuth().signOut(); navigate({ to: "/auth", replace: true });
  }
  return <><header className="game-header sticky top-0 z-40 border-b border-border backdrop-blur-xl">
    <div className="game-header-inner mx-auto grid max-w-[100vw] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 px-3 py-3 max-md:gap-x-1.5 max-md:gap-y-1.5 max-md:px-2 max-md:py-2 sm:px-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-4 lg:px-6 lg:py-2">
      <div className="flex min-w-0 items-center gap-6">
      <Link to="/" data-secret-logo aria-label="ZENKAI — Accueil et Boosters" className="game-logo flex min-w-0 items-center gap-2 max-md:gap-1">
        <span className="game-logo-mark grid size-9 shrink-0 place-items-center max-md:size-8"><Zap className="size-6 max-md:size-5" /></span>
        <span className="min-w-0"><span className="block font-display text-xl font-black italic max-md:text-lg md:text-2xl">ZENKAI</span><span className="hidden text-[8px] font-semibold text-muted-foreground sm:block">ANIME CARD COLLECTION</span></span>
      </Link>
        <div className="hidden w-40 shrink-0 border-l border-border pl-4 2xl:block">
          <LocalLevel compact />
        </div>
      </div>
      <nav aria-label="Navigation principale" className="col-span-2 row-start-2 hidden min-w-0 items-center justify-center gap-4 md:flex lg:col-span-1 lg:col-start-2 lg:row-start-1 xl:gap-6">
        {tabs.filter(tab => ["/", "/collection", "/market", "/friends", "/echanges"].includes(tab.to)).sort((a, b) => ["/", "/collection", "/market", "/friends", "/echanges"].indexOf(a.to) - ["/", "/collection", "/market", "/friends", "/echanges"].indexOf(b.to)).map(tab => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: true }}
            className={`${tab.to === "/friends" || tab.to === "/echanges" ? "hidden 2xl:inline-flex" : "inline-flex"} items-center gap-2 whitespace-nowrap border-b-2 border-transparent py-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-amber-400 aria-[current=page]:text-amber-300`}
          >
            <tab.icon aria-hidden className="hidden size-4 xl:block" />
            {tab.to === "/collection" ? "Collection" : tab.label}
          </Link>
        ))}
        {renaissancePreviewEnabled && <Link to="/renaissance" activeOptions={{ exact: true }} className="hidden items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent py-4 text-sm font-semibold text-violet-300 hover:text-violet-100 aria-[current=page]:border-violet-400 aria-[current=page]:text-violet-100 2xl:inline-flex"><Flame aria-hidden className="size-4" /> Renaissance</Link>}
        <details ref={desktopPlusMenu} className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 whitespace-nowrap py-4 text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            Plus <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="absolute left-0 top-full z-50 mt-1 flex w-56 flex-col gap-1 rounded-xl border border-border bg-background p-2 shadow-2xl">
            <div className="contents 2xl:hidden">
            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Social</p>
            {tabs.filter(tab => tab.to === "/friends" || tab.to === "/echanges").map(tab => (
              <Link key={tab.to} to={tab.to} onClick={closeDesktopPlusMenu} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-white/5">
                <tab.icon className="size-4" /> {tab.label}
              </Link>
            ))}
            <div className="my-1 border-t border-border" />
            </div>
            {renaissancePreviewEnabled && <div className="2xl:hidden"><Link to="/renaissance" onClick={closeDesktopPlusMenu} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-violet-300 hover:bg-violet-500/10"><Flame className="size-4" /> Renaissance</Link><div className="my-1 border-t border-border" /></div>}
            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Avantages</p>
            <Link to="/boutique" onClick={closeDesktopPlusMenu} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-white/5">
              <ShoppingBag className="size-4" /> Boutique
            </Link>
            <div className="px-2 py-1 [&>button]:w-full 2xl:hidden">
              <ZenkaiPlus cards={cards.data ?? []} />
            </div>
            <div className="my-1 border-t border-border" />
            <div aria-disabled="true" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground opacity-60">
              <CalendarDays className="size-4" /> Événements
              <span className="ml-auto text-[10px]">À venir</span>
            </div>
          </div>
        </details>
      </nav>
      <div className="col-start-2 row-start-1 flex min-w-0 flex-wrap items-center justify-end gap-2 max-md:flex-nowrap max-md:gap-1 lg:col-start-3 lg:flex-nowrap">
        <div className="hidden shrink-0 2xl:block">
          <ZenkaiPlus cards={cards.data ?? []} />
        </div>
        <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-white/5 px-3 py-2 text-xs font-semibold text-amber-400 max-md:gap-1 max-md:px-2 max-md:py-1.5 max-md:text-[10px]" role={guestZenError ? "alert" : undefined}><Coins className="size-4 shrink-0" aria-hidden />{guestZenError ? (beta2 ? "Zen indisponibles" : "Zen locaux indisponibles") : guestZen === null ? "…" : `${guestZen.toLocaleString("fr-FR")} Zen${beta2 ? "" : " (local)"}`}</span>
        <Link
          to="/eveil"
          aria-label="Missions"
          title="Missions"
          className="relative hidden size-10 shrink-0 items-center justify-center rounded-full border border-border bg-white/5 text-muted-foreground hover:text-amber-300 md:flex aria-[current=page]:text-amber-300"
        >
          <ScrollText className="size-5" />
          {readyMissions > 0 && <span aria-label={`${readyMissions} récompense${readyMissions > 1 ? "s" : ""} disponible${readyMissions > 1 ? "s" : ""}`} className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-black">{readyMissions}</span>}
        </Link>

        <details ref={mobileMenu} className="relative order-last shrink-0 md:hidden">
          <summary aria-label="Plus de navigation" className="grid min-h-11 min-w-11 cursor-pointer list-none place-items-center rounded-md border border-border"><Menu className="size-5" /></summary>
          <div className="absolute right-0 top-full z-50 mt-2 flex w-48 flex-col gap-1 rounded-xl border border-border bg-background p-2 shadow-xl">
            {tabs.filter((tab) => tab.to === "/echanges" || tab.to === "/boutique" || tab.to === "/friends").map((tab) => (
              <Link key={tab.to} to={tab.to} onClick={closeMobileMenu} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm"><tab.icon className="size-4" />{tab.label}</Link>
            ))}
            {renaissancePreviewEnabled && <Link to="/renaissance" onClick={closeMobileMenu} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-semibold text-violet-300 hover:bg-violet-500/10"><Flame className="size-4" /> Renaissance</Link>}
            <ZenkaiPlus cards={cards.data ?? []} />
            <SoundSettings />
            {session ? <Button variant="ghost" onClick={signOut}>Se déconnecter</Button> : guest ? <>
              <Button variant="ghost" className="min-h-11" disabled={googleLoading} onClick={signInGoogle}>{googleLoading ? "Connexion…" : "Connexion Google"}</Button>
              <Link to="/auth" onClick={closeMobileMenu} className="flex min-h-11 items-center px-2 text-sm">Connexion</Link>
              <Button variant="ghost" onClick={leaveGuestMode}>Quitter le mode invité</Button>
            </> : <><Button variant="ghost" className="min-h-11" disabled={googleLoading} onClick={signInGoogle}>{googleLoading ? "Connexion…" : "Connexion Google"}</Button><Link to="/auth" onClick={closeMobileMenu} className="flex min-h-11 items-center px-2 text-sm">E-mail</Link></>}
          </div>
        </details>
        <NotificationBell
          key={notificationsScope ?? "anonymous"}
          scope={notificationsScope}
          onNavigate={(destination) => {
            const navigation = destination === "/#recompenses"
              ? navigate({ to: "/", hash: "recompenses" })
              : destination === "/market#encheres"
                ? navigate({ to: "/market", hash: "encheres" })
                : destination === "/market#mes-ventes"
                  ? navigate({ to: "/market", hash: "mes-ventes" })
                  : destination === "/market#mes-encheres"
                    ? navigate({ to: "/market", hash: "mes-encheres" })
                    : navigate({ to: destination, hash: "" });
            void Promise.resolve(navigation).then(() => {
              window.dispatchEvent(new CustomEvent(NOTIFICATION_NAVIGATION_EVENT, { detail: destination }));
            }).catch(error => console.error("Navigation notification impossible", error));
          }}
        />
        <details ref={desktopProfileMenu} className="relative hidden shrink-0 md:block">
          <summary aria-label="Espace joueur" title="Espace joueur" className={`flex size-11 cursor-pointer list-none items-center justify-center rounded-full border ${savedAvatarSettings ? "border-transparent" : "border-amber-400/60"} bg-white/5 [&::-webkit-details-marker]:hidden`}>
            {savedAvatarSettings ? <CompactProfileAvatar image={avatar} username={playerName} frame={savedAvatarSettings.avatarFrame} equippedFrame={savedAvatarSettings.equippedCosmetics.frame} level={avatarAppearanceLevel} /> : plusActive ? <PlusAvatar image={plusAvatar ?? avatar} name="Ton avatar" active /> : (session || (guest && profileAvatar)) && avatar ? <img loading="lazy" decoding="async" src={avatar} alt={profileAvatar ? "Ton avatar" : "Avatar Son Goku"} className="size-10 rounded-full object-cover" /> : <UserRound className="size-5 text-amber-300" />}
          </summary>
          <div className="absolute right-0 top-full z-50 mt-2 flex w-72 flex-col gap-3 rounded-xl border border-border bg-background p-3 shadow-2xl">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Espace joueur</p>
            <PlayerProfileDialog />
            <SoundSettings />
            <div className="border-t border-border" />
            {session ? <div aria-label="Profil joueur" className="player-panel grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-foreground/5 p-2">
          <div className="min-w-0"><p style={{ color: usernameColor }} className="max-w-28 truncate text-[11px] font-semibold">{playerName}</p>{plusActive && <PlusBadge tier={getSubscriptionTier(plus.state)} />}<LocalLevel compact /><div className="player-metrics mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-muted-foreground"><span title="Zenkai Coins" className="flex items-center gap-1 whitespace-nowrap"><Coins className="size-3 text-rarity-legendaire" /> {game.data?.coins ?? "…"}</span><span aria-label="Boosters disponibles" className="flex items-center gap-1 text-accent"><Package className="size-3" />{stock === null ? "…" : stock + (game.data?.bonus_boosters ?? 0)}</span></div></div>
          <Button variant="ghost" size="icon" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter" className="size-7"><LogOut className="size-3.5" /></Button>
        </div> : guest ? (
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
            <span className="rounded-md border border-border bg-foreground/5 px-2 py-1.5 text-[10px] font-semibold sm:text-xs">
              Invité local
            </span>
            {plusActive && <PlusBadge tier={getSubscriptionTier(plus.state)} />}
            <LocalLevel compact />
            <Button variant="ghost" size="sm" disabled={googleLoading} onClick={signInGoogle} className="px-2 text-[10px] sm:text-xs">
              {googleLoading ? "Connexion…" : "Connexion Google"}
            </Button>
            <Link
              to="/auth"
              className="px-1 text-[10px] text-muted-foreground hover:text-foreground sm:text-xs"
            >
              Connexion
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={leaveGuestMode}
              aria-label="Quitter le mode invité"
              title="Quitter le mode invité"
              className="size-7"
            >
              <LogOut className="size-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1">
            <LocalLevel compact />
            <Button
              variant="glass"
              size="sm"
              disabled={googleLoading}
              onClick={signInGoogle}
              className="px-2 text-[10px] sm:text-xs"
            >
              {googleLoading ? "Connexion…" : "Connexion Google"}
            </Button>
            <Button variant="ghost" size="sm" asChild className="px-2 text-[10px] sm:text-xs">
              <Link to="/auth">E-mail</Link>
            </Button>
          </div>
        )}
          </div>
        </details>
      </div>
      <div className="col-span-2 row-start-2 min-w-0 md:hidden">
        <LocalLevel compact horizontal />
      </div>
    </div>
  </header>
  <nav aria-label="Navigation mobile" onClick={closeMobileMenu} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-xl md:hidden">
    {tabs.filter((tab) => tab.to === "/" || tab.to === "/collection" || tab.to === "/market" || tab.to === "/eveil").sort((a, b) => ["/", "/collection", "/market", "/eveil"].indexOf(a.to) - ["/", "/collection", "/market", "/eveil"].indexOf(b.to)).map((tab) => (
      <Link key={tab.to} to={tab.to} activeOptions={{ exact: true }} activeProps={{ className: "text-amber-300" }} className="relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-[10px] text-muted-foreground">
        <tab.icon className="size-5" />
        <span>{tab.to === "/collection" ? "Collection" : tab.label}</span>
        {tab.to === "/eveil" && readyMissions > 0 && <span aria-label={`${readyMissions} récompense${readyMissions > 1 ? "s" : ""} disponible${readyMissions > 1 ? "s" : ""}`} className="absolute right-1 top-1 rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-black">{readyMissions}</span>}
      </Link>
    ))}
    <PlayerProfileDialog trigger={<button type="button" className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-[10px] text-muted-foreground">{savedAvatarSettings ? <CompactProfileAvatar size="mobile" image={avatar} username={playerName} frame={savedAvatarSettings.avatarFrame} equippedFrame={savedAvatarSettings.equippedCosmetics.frame} level={avatarAppearanceLevel} /> : <UserRound className="size-5" />}Profil</button>} />
  </nav></>;
}
