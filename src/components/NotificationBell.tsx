import { playZenkaiSound } from "@/lib/sfx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readBeta2Notifications, changeBeta2Notification, respondBeta2FriendRequest } from "@/lib/notifications.beta2";
const beta2 = import.meta.env.MODE === "beta2";
import { Bell, BellOff, Check, CheckCheck, X, Trash2, ArrowRight } from "lucide-react";
import {
  type GameNotification,
  type NotificationCategory,
  type NotificationDestination,
  notificationDestination,
  notificationDestinationLabel,
  NOTIFICATIONS_EVENT,
  FRIENDSHIPS_UPDATED_EVENT,
  readNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  removeNotification,
  clearNotifications,
} from "@/lib/notifications";

const labels: Record<NotificationCategory, string> = {
  progression: "Progression",
  missions: "Missions",
  social: "Social",
  echanges: "Échanges",
  marche: "Marché",
  collection: "Collection",
  plus: "Zenkai+",
  evenements: "Événements",
  systeme: "Système",
};

type BellProps = {
  scope: string | null;
  onNavigate?: (destination: NotificationDestination) => void;
};

function useOnlineBell(scope: string | null) {
  const client = useQueryClient();
  const id = scope?.startsWith("account:") ? scope.slice(8) : "";
  const query = useQuery({
    queryKey: ["beta2-notifications", id],
    queryFn: () => readBeta2Notifications(id),
    enabled: !!id,
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const refresh = useCallback(() => {
    if (id) void client.invalidateQueries({ queryKey: ["beta2-notifications", id], exact: true });
  }, [client, id]);
  const updateItems = useCallback((update: (rows: GameNotification[]) => GameNotification[]) => {
    if (id) client.setQueryData<GameNotification[]>(["beta2-notifications", id], rows => update(rows ?? []));
  }, [client, id]);
  return { items: query.data ?? [], error: query.isError, updatedAt: query.dataUpdatedAt, refresh, updateItems };
}

function OnlineNotificationBell(props: BellProps) {
  const online = useOnlineBell(props.scope);
  return <NotificationBellView {...props} online={online} />;
}

export function NotificationBell(props: BellProps) {
  return beta2 ? <OnlineNotificationBell key={props.scope ?? "anonymous"} {...props} /> : <NotificationBellView {...props} />;
}

function NotificationBellView({ scope, onNavigate, online }: BellProps & { online?: ReturnType<typeof useOnlineBell> }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [localItems, setLocalItems] = useState<GameNotification[]>([]);
  const [localError, setError] = useState(false);
  const items = online?.items ?? localItems;
  const error = localError || !!online?.error;
  const setItems = online?.updateItems ?? setLocalItems;
  const onlineRefresh = online?.refresh;
  useEffect(() => { if (online?.updatedAt) setError(false); }, [online?.updatedAt]);
  const refreshRef = useRef<() => void>(() => {});
  const lock = useRef(false);
  const activeScope = useRef<string | null>(null);
  useEffect(() => {
    activeScope.current = scope;
    return () => { activeScope.current = null; };
  }, [scope]);
  const [pendingFriend, setPendingFriend] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (beta2) { onlineRefresh?.(); return; }
      if (!scope) {
        setLocalItems([]);
        setError(false);
        return;
      }
      try {
        setLocalItems(readNotifications(scope).filter(item => item.category === "marche"));
        setError(false);
      } catch {
        setLocalItems([]);
        setError(true);
      }
    };

    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) {
        if (menu.current) menu.current.open = false;
      }
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    };

    const element = menu.current;

    const positionPanel = () => {
      if (!element?.open) return;
      const top = Math.ceil(element.getBoundingClientRect().bottom + 8);
      element.style.setProperty("--notification-top", `${top}px`);
    };

    const onToggle = () => {
      positionPanel();
      if (beta2 && element?.open) refresh();
    };

    element?.addEventListener("toggle", onToggle);
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, true);
    window.addEventListener("focus", refresh);
    window.addEventListener(FRIENDSHIPS_UPDATED_EVENT, refresh);

    refreshRef.current = refresh;
    if (!beta2) refresh();
    window.addEventListener(NOTIFICATIONS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      element?.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel, true);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(FRIENDSHIPS_UPDATED_EVENT, refresh);
      refreshRef.current = () => {};
      window.removeEventListener(NOTIFICATIONS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [scope, onlineRefresh]);

  const seenSounds = useRef<{ scope: string | null; ids: Set<string> } | null>(null);
  useEffect(() => {
    if (!scope || error || (beta2 && !online?.updatedAt)) return;
    const previous = seenSounds.current;
    if (!previous || previous.scope !== scope) {
      seenSounds.current = { scope, ids: new Set(items.map(item => item.id)) };
      return;
    }
    const fresh = items.some(item => !item.read && !previous.ids.has(item.id));
    items.forEach(item => previous.ids.add(item.id));
    if (fresh && !document.hidden) playZenkaiSound("notify");
  }, [scope, error, online?.updatedAt, items]);
  const unread = items.filter(item => !item.read).length;

  function run(action: (scope: string) => void, online: "read"|"all"|"remove"|"clear", id?: string) {
    if (!scope) return;
    if (beta2) {
      if (!scope.startsWith("account:") || lock.current) return;
      lock.current = true;
      void changeBeta2Notification(scope.slice(8), online, id).then(() => {
        refreshRef.current();
      }).catch(() => setError(true)).finally(() => { lock.current = false; });
      return;
    }
    try {
      action(scope);
    } catch {
      setError(true);
    }
  }

  async function openDestination(item: GameNotification, destination: NotificationDestination) {
    if (!scope || lock.current) return;
    lock.current = true;
    setActionError(null);
    try {
      if (beta2) {
        if (!scope.startsWith("account:")) return;
        if (!item.read) await changeBeta2Notification(scope.slice(8), "read", item.id);
      } else if (!item.read) {
        markNotificationRead(scope, item.id);
      }
      if (activeScope.current !== scope) return;
      setItems(rows => rows.map(row => row.id === item.id ? { ...row, read: true } : row));
      if (menu.current) menu.current.open = false;
      if (onNavigate) onNavigate(destination);
      else window.location.assign(destination);
      if (beta2) refreshRef.current();
    } catch {
      if (activeScope.current === scope) setActionError("Impossible d'ouvrir la notification. Réessaie.");
    } finally {
      lock.current = false;
    }
  }

  async function respond(item: GameNotification, accept: boolean) {
    if (
      !beta2 ||
      !scope?.startsWith("account:") ||
      lock.current ||
      item.category !== "social" ||
      item.friendshipStatus !== "pending" ||
      !item.friendshipId
    ) return;

    lock.current = true;
    setPendingFriend(item.id);
    setActionError(null);

    try {
      await respondBeta2FriendRequest(
        scope.slice(8),
        item.friendshipId,
        accept,
      );

      setItems(rows => rows.map((row): GameNotification =>
        row.id === item.id ? {
          ...row,
          read: true,
          friendshipStatus: accept ? "accepted" : "unavailable",
        } : row
      ));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Impossible de traiter la demande."
      );
    } finally {
      lock.current = false;
      setPendingFriend(null);
      window.dispatchEvent(new Event(FRIENDSHIPS_UPDATED_EVENT));
    }
  }

  return (
    <details ref={menu} className="relative shrink-0">
      <summary
        aria-label="Notifications"
        title="Notifications"
        className="relative flex size-10 cursor-pointer list-none items-center justify-center rounded-full border border-border bg-white/5 text-muted-foreground hover:text-amber-300 [&::-webkit-details-marker]:hidden"
      >
        <Bell className="size-5" />
        {!error && unread > 0 && (
          <span
            aria-label={`${unread} notification${unread > 1 ? "s" : ""} non lue${unread > 1 ? "s" : ""}`}
            className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-500 px-1 text-center text-[10px] font-black text-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </summary>

      <div className="absolute right-0 top-full z-50 mt-3 flex w-[min(22rem,calc(100vw-5rem))] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl max-md:fixed max-md:inset-x-3 max-md:top-[var(--notification-top,4rem)] max-md:mt-0 max-md:w-auto max-md:max-h-[calc(100dvh_-_var(--notification-top,4rem)_-_0.75rem)]">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border p-3">
          <div>
            <h2 className="text-sm font-bold">Notifications</h2>
            <p className="text-[11px] text-muted-foreground">
              {error ? "Historique indisponible" : `${unread} non lue(s)`}
            </p>
          </div>
          <button
            type="button"
            disabled={error || unread === 0 || pendingFriend !== null}
            onClick={() => run((scope) => markAllNotificationsRead(scope, "marche"), "all")}
            className="flex items-center gap-1 text-xs text-amber-300 disabled:opacity-40"
          >
            <CheckCheck className="size-4" /> Tout lire
          </button>
        </div>

        {actionError && (
          <p role="alert" className="shrink-0 break-words p-3 text-xs text-red-400">
            {actionError}
          </p>
        )}

        <div className="min-h-0 max-h-[50vh] overflow-y-auto overscroll-contain">
          {error ? (
            <p role="alert" className="p-5 text-center text-xs text-red-400">
              {import.meta.env.MODE === "beta2"
                ? "Notifications serveur indisponibles. Réessaie dans quelques instants."
                : "Impossible de lire ou modifier les notifications locales."}
            </p>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-8 text-muted-foreground">
              <BellOff className="size-8 opacity-50" />
              <p className="text-sm">Aucune notification</p>
            </div>
          ) : items.map(item => {
            const destination = notificationDestination(item);
            return (
            <div
              key={item.id}
              className={`flex items-start gap-2 border-b border-border p-3 ${item.read ? "" : "bg-amber-400/5"}`}
            >
              <span className={`mt-2 size-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-amber-400"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold text-amber-300">
                  {labels[item.category] ?? "Système"}
                </p>
                {beta2 && item.friendshipStatus === "pending" && (
                  <div className="mt-2 flex min-w-0 items-center gap-2">
                    <NotificationFriendAvatar
                      key={item.requesterAvatarUrl ?? ""}
                      username={item.requesterName ?? ""}
                      avatarUrl={item.requesterAvatarUrl ?? null}
                    />
                    <p className="min-w-0 break-words text-sm font-bold">
                      {item.requesterName || "Joueur"}
                    </p>
                  </div>
                )}
                {destination ? (
                  <a
                    href={destination}
                    onClick={(event) => {
                      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      void openDestination(item, destination);
                    }}
                    className="mt-1 block rounded-md py-1 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <p className="break-words text-xs">{item.message}</p>
                    <time className="mt-1 block text-[10px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString("fr-FR")}
                    </time>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                      {notificationDestinationLabel(destination)} <ArrowRight className="size-3" />
                    </span>
                  </a>
                ) : (
                  <>
                    <p className="mt-1 break-words text-xs">{item.message}</p>
                    <time className="mt-1 block text-[10px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString("fr-FR")}
                    </time>
                  </>
                )}
                {beta2 && item.category === "social" &&
                  item.friendshipStatus === "pending" && item.friendshipId && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={pendingFriend !== null}
                      onClick={() => void respond(item, true)}
                      className="flex min-h-11 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                    >
                      <Check className="size-4 shrink-0" />
                      {pendingFriend === item.id ? "Traitement…" : "Accepter"}
                    </button>
                    <button
                      type="button"
                      disabled={pendingFriend !== null}
                      onClick={() => void respond(item, false)}
                      className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-red-400/40 px-2 py-2 text-xs font-bold text-red-400 hover:bg-red-400/10 disabled:opacity-50"
                    >
                      <X className="size-4 shrink-0" />
                      Refuser
                    </button>
                  </div>
                )}
                {beta2 && item.friendshipStatus === "accepted" && (
                  <p className="mt-2 text-xs font-semibold text-emerald-400">
                    Demande acceptée
                  </p>
                )}
                {beta2 && item.friendshipStatus === "unavailable" && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Demande traitée ou annulée
                  </p>
                )}
              </div>
              {!item.read && (
                <button
                  type="button"
                  aria-label="Marquer comme lu"
                  title="Marquer comme lu"
                  className="p-2 text-muted-foreground hover:text-amber-300"
                  onClick={() => run((scope) => markNotificationRead(scope, item.id), "read", item.id)}
                >
                  <Check className="size-4" />
                </button>
              )}
              <button
                type="button"
                aria-label="Supprimer la notification"
                title="Supprimer la notification"
                className="p-2 text-muted-foreground hover:text-red-400"
                onClick={() => run((scope) => removeNotification(scope, item.id), "remove", item.id)}
              >
                <X className="size-4" />
              </button>
            </div>
            );
          })}
        </div>

        <div className="shrink-0 border-t border-border p-3 text-center">
          <button
            type="button"
            disabled={error || items.length === 0 || pendingFriend !== null}
            onClick={() => run((scope) => clearNotifications(scope, "marche"), "clear")}
            className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-red-400 disabled:opacity-40"
          >
            <Trash2 className="size-3.5" /> Effacer les notifications
          </button>
        </div>
      </div>
    </details>
  );
}


function NotificationFriendAvatar({
  username,
  avatarUrl,
}: {
  username: string;
  avatarUrl: string | null;
}) {
  const [imageError, setImageError] = useState(false);

  return (
    <span
      aria-hidden
      className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-amber-400/40 bg-amber-400/10 font-bold text-amber-300"
    >
      {avatarUrl && !imageError ? (
        <img
          src={avatarUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          onError={() => setImageError(true)}
        />
      ) : (
        username.trim().charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}
