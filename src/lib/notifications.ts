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

export type NotificationDestination =
  | "/eveil"
  | "/collection"
  | "/friends"
  | "/echanges"
  | "/market"
  | "/market#encheres";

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
  if (item.destination) return item.destination;
  switch (item.category) {
    case "progression":
    case "missions": return "/eveil";
    case "collection": return "/collection";
    case "social": return "/friends";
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
      ["/eveil", "/collection", "/friends", "/echanges", "/market", "/market#encheres"].includes(item.destination))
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
