import { useEffect, useRef, useState } from "react";
import { readBeta2Notifications, changeBeta2Notification } from "@/lib/notifications.beta2";
const beta2 = import.meta.env.MODE === "beta2";
import { Bell, BellOff, Check, CheckCheck, X, Trash2, ArrowRight } from "lucide-react";
import {
  type GameNotification,
  type NotificationCategory,
  type NotificationDestination,
  notificationDestination,
  NOTIFICATIONS_EVENT,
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

export function NotificationBell({ scope, onNavigate }: {
  scope: string | null;
  onNavigate?: (destination: NotificationDestination) => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [items, setItems] = useState<GameNotification[]>([]);
  const [error, setError] = useState(false);
  const refreshRef = useRef<() => void>(() => {});
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    let loading = false;
    if (beta2) { setItems([]); setError(false); }
    const refresh = () => {
      if (beta2) {
        if (!scope?.startsWith("account:") || loading) return;
        loading = true;
        void readBeta2Notifications(scope.slice(8)).then(rows => {
          if (active) { setItems(rows); setError(false); }
        }).catch(() => {
          if (active) { setItems([]); setError(true); }
        }).finally(() => { loading = false; });
        return;
      }

      if (!scope) {
        setItems([]);
        setError(false);
        return;
      }
      try {
        setItems(readNotifications(scope).filter(item => item.category === "marche"));
        setError(false);
      } catch {
        setItems([]);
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

    refreshRef.current = refresh;
    refresh();
    const timer = beta2 ? window.setInterval(refresh, 15000) : undefined;
    window.addEventListener(NOTIFICATIONS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      active = false;
      refreshRef.current = () => {};
      if (timer !== undefined) window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [scope]);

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

      <div className="absolute right-0 top-full z-50 mt-3 w-[min(22rem,calc(100vw-5rem))] overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <div>
            <h2 className="text-sm font-bold">Notifications</h2>
            <p className="text-[11px] text-muted-foreground">
              {error ? "Historique indisponible" : `${unread} non lue(s)`}
            </p>
          </div>
          <button
            type="button"
            disabled={error || unread === 0}
            onClick={() => run((scope) => markAllNotificationsRead(scope, "marche"), "all")}
            className="flex items-center gap-1 text-xs text-amber-300 disabled:opacity-40"
          >
            <CheckCheck className="size-4" /> Tout lire
          </button>
        </div>

        <div className="max-h-[50vh] overflow-y-auto">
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
                <p className="mt-1 break-words text-xs">{item.message}</p>
                <time className="mt-1 block text-[10px] text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString("fr-FR")}
                </time>
                {destination && (
                  <a
                    href={destination}
                    onClick={(event) => {
                      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      run((scope) => markNotificationRead(scope, item.id), "read", item.id);
                      if (onNavigate) {
                        event.preventDefault();
                        if (menu.current) menu.current.open = false;
                        onNavigate(destination);
                      }
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:underline"
                  >
                    {item.destination?.startsWith("/market") ? "Voir l'annonce" : "Voir la page"}
                    <ArrowRight className="size-3" />
                  </a>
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

        <div className="p-3 text-center">
          <button
            type="button"
            disabled={error || items.length === 0}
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
