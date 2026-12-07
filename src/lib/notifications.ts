export type NotificationCategory =
  | "progression"
  | "missions"
  | "social"
  | "echanges"
  | "marche"
  | "collection"
  | "plus"
  | "evenements"
  | "systeme";

export const NOTIFICATION_DESTINATIONS = [
  "/eveil", "/collection", "/friends", "/echanges", "/market",
  "/market#encheres", "/market#mes-ventes", "/market#mes-encheres",
  "/#recompenses",
] as const;

export type NotificationDestination = typeof NOTIFICATION_DESTINATIONS[number];

export const NOTIFICATION_NAVIGATION_EVENT = "zenkai:notification-navigation";

export function isNotificationDestination(value: unknown): value is NotificationDestination {
  return typeof value === "string" && NOTIFICATION_DESTINATIONS.some(path => path === value);
}

export function notificationDestinationLabel(destination: NotificationDestination): string {
  switch (destination) {
    case "/#recompenses": return "Voir mes récompenses";
    case "/market#mes-ventes": return "Voir mes ventes";
    case "/market#mes-encheres": return "Voir mes enchères";
    case "/market#encheres": return "Voir les enchères";
    case "/market": return "Voir le marché";
    case "/collection": return "Voir ma collection";
    case "/friends": return "Voir mes amis";
    case "/echanges": return "Voir les échanges";
    case "/eveil": return "Voir ma progression";
  }
}

export type GameNotification = {
  id: string;
  category: NotificationCategory;
  message: string;
  createdAt: number;
  read: boolean;
  destination?: NotificationDestination;
  friendshipId?: string;
  friendshipStatus?: "pending" | "accepted" | "unavailable";
  requesterName?: string;
  requesterAvatarUrl?: string;
};

export function notificationDestination(
  item: GameNotification,
): NotificationDestination | undefined {
  if (isNotificationDestination(item.destination)) return item.destination;
  switch (item.category) {
    case "progression":
    case "missions": return "/eveil";
    case "collection": return "/collection";
    case "social": return item.friendshipStatus ? "/friends" : undefined;
    case "echanges": return "/echanges";
    case "marche": return "/market";
    default: return undefined;
  }
}

export const MAX_NOTIFICATIONS = 100;
export const NOTIFICATIONS_EVENT = "zenkai:notifications-updated";
export const FRIENDSHIPS_UPDATED_EVENT = "zenkai:friendships-updated";

export function notificationScope(
  userId: string | null,
  guest: boolean,
): string | null {
  return userId ? `account:${userId}` : guest ? "guest" : null;
}

function storageKey(scope: string): string {
  return `zenkai:notifications:v1:${scope}`;
}

export function readNotifications(scope: string): GameNotification[] {
  const raw = localStorage.getItem(storageKey(scope));
  if (raw === null) return [];

  const data = JSON.parse(raw);

  if (!Array.isArray(data) || !data.every(item =>
    item &&
    typeof item.id === "string" &&
    typeof item.category === "string" &&
    typeof item.message === "string" &&
    typeof item.createdAt === "number" &&
    Number.isFinite(item.createdAt) &&
    typeof item.read === "boolean" &&
    (item.destination === undefined ||
      isNotificationDestination(item.destination))
  )) {
    throw new Error("Historique des notifications invalide.");
  }

  return data;
}

function saveNotifications(
  scope: string,
  items: GameNotification[],
): void {
  localStorage.setItem(
    storageKey(scope),
    JSON.stringify(items.slice(0, MAX_NOTIFICATIONS)),
  );

  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT, {
    detail: { scope },
  }));
}

export function addNotification(
  scope: string,
  category: NotificationCategory,
  message: string,
  destination?: NotificationDestination,
): GameNotification {
  const items = readNotifications(scope);

  const notification: GameNotification = {
    id: crypto.randomUUID(),
    category,
    message,
    createdAt: Date.now(),
    read: false,
    ...(destination ? { destination } : {}),
  };

  saveNotifications(scope, [notification, ...items]);
  return notification;
}

export function markNotificationRead(
  scope: string,
  id: string,
): void {
  saveNotifications(scope, readNotifications(scope).map(item =>
    item.id === id ? { ...item, read: true } : item,
  ));
}

export function markAllNotificationsRead(scope: string, category?: NotificationCategory): void {
  saveNotifications(scope, readNotifications(scope).map(item => ({
    ...item,
    read: !category || item.category === category ? true : item.read,
  })));
}

export function removeNotification(
  scope: string,
  id: string,
): void {
  saveNotifications(scope, readNotifications(scope).filter(
    item => item.id !== id,
  ));
}

export function clearNotifications(scope: string, category?: NotificationCategory): void {
  saveNotifications(scope, category ? readNotifications(scope).filter(item => item.category !== category) : []);
}
