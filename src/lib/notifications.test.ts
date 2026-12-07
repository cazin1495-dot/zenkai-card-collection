import { beforeEach, describe, expect, it } from "vitest";
import {
  addNotification,
  readNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  removeNotification,
  clearNotifications,
  notificationScope,
  MAX_NOTIFICATIONS,
  notificationDestination,
  isNotificationDestination,
} from "./notifications";

describe("notification center", () => {
  beforeEach(() => localStorage.clear());

  it("creates an unread notification", () => {
    addNotification("guest", "progression", "Niveau 2 atteint !");
    expect(readNotifications("guest")).toHaveLength(1);
    expect(readNotifications("guest")[0]?.read).toBe(false);
  });

  it("keeps the newest notification first", () => {
    addNotification("guest", "missions", "Premiere");
    addNotification("guest", "missions", "Deuxieme");
    expect(readNotifications("guest")[0]?.message).toBe("Deuxieme");
  });

  it("isolates notifications between accounts and guests", () => {
    addNotification("account:alice", "social", "Alice");
    addNotification("account:bob", "social", "Bob");
    expect(readNotifications("account:alice")[0]?.message).toBe("Alice");
    expect(readNotifications("account:bob")[0]?.message).toBe("Bob");
    expect(readNotifications("guest")).toEqual([]);
  });

  it("marks one notification as read", () => {
    const first = addNotification("guest", "missions", "A");
    addNotification("guest", "missions", "B");
    markNotificationRead("guest", first.id);
    expect(readNotifications("guest").filter(item => !item.read)).toHaveLength(1);
  });

  it("marks every notification as read", () => {
    addNotification("guest", "missions", "A");
    addNotification("guest", "marche", "B");
    markAllNotificationsRead("guest");
    expect(readNotifications("guest").every(item => item.read)).toBe(true);
  });

  it("removes a single notification", () => {
    const first = addNotification("guest", "missions", "A");
    addNotification("guest", "missions", "B");
    removeNotification("guest", first.id);
    expect(readNotifications("guest")).toHaveLength(1);
  });

  it("clears notifications without affecting other accounts", () => {
    addNotification("guest", "missions", "A");
    addNotification("account:alice", "missions", "B");
    clearNotifications("guest");
    expect(readNotifications("guest")).toEqual([]);
    expect(readNotifications("account:alice")).toHaveLength(1);
  });

  it("limits notification history", () => {
    for (let i = 0; i <= MAX_NOTIFICATIONS; i++) {
      addNotification("guest", "systeme", String(i));
    }
    expect(readNotifications("guest")).toHaveLength(MAX_NOTIFICATIONS);
    expect(readNotifications("guest")[0]?.message).toBe(String(MAX_NOTIFICATIONS));
  });

  it("does not overwrite corrupted notification storage", () => {
    const key = "zenkai:notifications:v1:guest";
    localStorage.setItem(key, "invalid");
    expect(() => addNotification("guest", "systeme", "A")).toThrow();
    expect(localStorage.getItem(key)).toBe("invalid");
  });

  it("uses the correct notification scope", () => {
    expect(notificationScope("alice", false)).toBe("account:alice");
    expect(notificationScope(null, true)).toBe("guest");
    expect(notificationScope(null, false)).toBeNull();
  });
});


describe("notification destinations", () => {
  it("preserves the new reward destination and the market tabs", () => {
    for (const target of ["/#recompenses", "/market#mes-ventes", "/market#mes-encheres"] as const) {
      const item = addNotification("guest", "social", "Gift", target);
      expect(notificationDestination(item)).toBe(target);
      expect(readNotifications("guest")[0]?.destination).toBe(target);
    }
  });
  it("does not redirect a generic social event to friends", () => {
    const item = addNotification("guest", "social", "Gift");
    expect(notificationDestination(item)).toBeUndefined();
    expect(notificationDestination({ ...item, friendshipStatus: "pending" })).toBe("/friends");
  });
  it("rejects external and unlisted destinations", () => {
    for (const value of ["https://example.invalid", "//example.invalid", "/auth", "/market#unknown"]) {
      expect(isNotificationDestination(value)).toBe(false);
    }
  });
});
