import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { notifyGameSuccess, notifyGameInfo } from "./game-notify";
import { readNotifications } from "./notifications";

describe("game notification integration", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(toast, "success").mockImplementation(() => "test");
    vi.spyOn(toast, "info").mockImplementation(() => "test-info");
  });

  afterEach(() => vi.restoreAllMocks());

  it("records a successful action in the correct account", () => {
    notifyGameSuccess("account:alice", "marche", "Carte vendue");
    expect(readNotifications("account:alice")[0]).toMatchObject({
      category: "marche",
      message: "Carte vendue",
      read: false,
    });
    expect(readNotifications("guest")).toEqual([]);
  });

  it("records informational auction notifications", () => {
    notifyGameInfo("guest", "marche", "Nouvelle surenchere");
    expect(readNotifications("guest")).toHaveLength(1);
    expect(readNotifications("guest")[0]).toMatchObject({
      category: "marche",
      message: "Nouvelle surenchere",
      read: false,
    });
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("preserves feedback when informational storage fails", () => {
    const key = "zenkai:notifications:v1:guest";
    localStorage.setItem(key, "invalid");
    expect(() => notifyGameInfo("guest", "marche", "Enchere")).not.toThrow();
    expect(toast.info).toHaveBeenCalledWith("Enchere");
    expect(localStorage.getItem(key)).toBe("invalid");
  });

  it("preserves existing toast options", () => {
    const options = { description: "Voir le marche" };
    notifyGameSuccess("guest", "marche", "Carte publiee", options);
    expect(toast.success).toHaveBeenCalledWith("Carte publiee", options);
    expect(readNotifications("guest")).toHaveLength(1);
  });

  it("keeps mission feedback outside notification history", () => {
    notifyGameSuccess("guest", "missions", "Mission terminee");
    expect(readNotifications("guest")).toEqual([]);
    expect(toast.success).toHaveBeenCalledWith("Mission terminee");
  });

  it("preserves the auction destination without a popup", () => {
    notifyGameSuccess("guest", "marche", "Carte publiee", {
      description: "Voir le marche",
    }, "/market#encheres");
    expect(readNotifications("guest")[0]?.destination).toBe("/market#encheres");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("does not interrupt an action when notification storage is invalid", () => {
    const key = "zenkai:notifications:v1:guest";
    localStorage.setItem(key, "invalid");
    expect(() => notifyGameSuccess("guest", "marche", "Carte vendue")).not.toThrow();
    expect(toast.success).toHaveBeenCalledWith("Carte vendue");
    expect(localStorage.getItem(key)).toBe("invalid");
  });

  it("does not record notifications without an authenticated or guest scope", () => {
    notifyGameSuccess(null, "systeme", "Information");
    expect(localStorage.length).toBe(0);
    expect(toast.success).toHaveBeenCalledWith("Information");
  });
});
