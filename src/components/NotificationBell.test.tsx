import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationBell } from "./NotificationBell";
import { addNotification, readNotifications } from "@/lib/notifications";

function openBell() {
  fireEvent.click(screen.getByLabelText("Notifications"));
}

describe("NotificationBell", () => {
  beforeEach(() => localStorage.clear());

  it("shows an empty notification center", () => {
    render(<NotificationBell scope="guest" />);
    openBell();
    expect(screen.getByText("Aucune notification")).toBeVisible();
  });

  it("updates the unread count immediately", () => {
    render(<NotificationBell scope="guest" />);
    act(() => {
      addNotification("guest", "marche", "Carte vendue !");
    });
    expect(screen.getByLabelText("1 notification non lue")).toHaveTextContent("1");
    openBell();
    expect(screen.getByText("Carte vendue !")).toBeVisible();
  });

  it("marks an individual notification as read", () => {
    addNotification("guest", "marche", "Enchere terminee");
    render(<NotificationBell scope="guest" />);
    openBell();
    fireEvent.click(screen.getByRole("button", { name: "Marquer comme lu" }));
    expect(readNotifications("guest")[0]?.read).toBe(true);
    expect(screen.queryByLabelText("1 notification non lue")).not.toBeInTheDocument();
    expect(screen.getByText("Enchere terminee")).toBeVisible();
  });

  it("marks all notifications as read", () => {
    addNotification("guest", "missions", "Ancienne mission");
    addNotification("guest", "marche", "A");
    addNotification("guest", "marche", "B");
    render(<NotificationBell scope="guest" />);
    openBell();
    fireEvent.click(screen.getByRole("button", { name: "Tout lire" }));
    expect(readNotifications("guest").filter(item => item.category === "marche").every(item => item.read)).toBe(true);
    expect(readNotifications("guest").find(item => item.category === "missions")?.read).toBe(false);
    expect(screen.queryByText("Ancienne mission")).toBeNull();
    expect(screen.getByText("0 non lue(s)")).toBeVisible();
  });

  it("deletes a notification individually", () => {
    addNotification("guest", "marche", "Notification test");
    render(<NotificationBell scope="guest" />);
    openBell();
    fireEvent.click(screen.getByRole("button", { name: "Supprimer la notification" }));
    expect(readNotifications("guest")).toEqual([]);
    expect(screen.getByText("Aucune notification")).toBeVisible();
  });

  it("clears the current history only", () => {
    addNotification("guest", "missions", "Ancienne mission");
    addNotification("guest", "marche", "A");
    addNotification("account:alice", "marche", "B");
    render(<NotificationBell scope="guest" />);
    openBell();
    fireEvent.click(screen.getByRole("button", { name: "Effacer les notifications" }));
    expect(readNotifications("guest")).toEqual([expect.objectContaining({ category: "missions", read: false })]);
    expect(readNotifications("account:alice")).toHaveLength(1);
  });

  it("isolates notifications when switching accounts", () => {
    addNotification("account:alice", "marche", "Message Alice");
    addNotification("account:bob", "marche", "Message Bob");
    const { rerender } = render(<NotificationBell scope="account:alice" />);
    openBell();
    expect(screen.getByText("Message Alice")).toBeVisible();
    rerender(<NotificationBell scope="account:bob" />);
    expect(screen.queryByText("Message Alice")).not.toBeInTheDocument();
    expect(screen.getByText("Message Bob")).toBeVisible();
  });

  it("preserves notifications after remounting", () => {
    addNotification("guest", "marche", "Carte favorite disponible");
    const { unmount } = render(<NotificationBell scope="guest" />);
    unmount();
    render(<NotificationBell scope="guest" />);
    openBell();
    expect(screen.getByText("Carte favorite disponible")).toBeVisible();
  });

  it("closes the notification center with Escape", () => {
    render(<NotificationBell scope="guest" />);
    openBell();
    const menu = screen.getByLabelText("Notifications").closest("details");
    expect(menu).toHaveAttribute("open");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu).not.toHaveAttribute("open");
  });

  it("links a market notification to its page and marks it read", () => {
    addNotification("guest", "marche", "Enchere terminee");
    const navigate = vi.fn();
    render(<NotificationBell scope="guest" onNavigate={navigate} />);
    openBell();
    const link = screen.getByRole("link", { name: /Voir le marché/ });
    expect(link).toHaveAttribute("href", "/market");
    fireEvent.click(link);
    expect(navigate).toHaveBeenCalledWith("/market");
    expect(readNotifications("guest")[0]?.read).toBe(true);
    expect(screen.getByLabelText("Notifications").closest("details")).not.toHaveAttribute("open");
  });

  it("preserves the shortcut to auction listings", () => {
    addNotification("guest", "marche", "Carte publiee", "/market#encheres");
    const navigate = vi.fn();
    render(<NotificationBell scope="guest" onNavigate={navigate} />);
    openBell();
    const link = screen.getByRole("link", { name: /Voir les enchères/ });
    expect(link).toHaveAttribute("href", "/market#encheres");
    fireEvent.click(link);
    expect(navigate).toHaveBeenCalledWith("/market#encheres");
  });

  it("reports corrupted storage without erasing it", () => {
    const key = "zenkai:notifications:v1:guest";
    localStorage.setItem(key, "invalid");
    render(<NotificationBell scope="guest" />);
    openBell();
    expect(screen.getByRole("alert")).toBeVisible();
    expect(localStorage.getItem(key)).toBe("invalid");
  });
});
