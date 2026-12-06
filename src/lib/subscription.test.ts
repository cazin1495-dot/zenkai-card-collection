// @vitest-environment jsdom
import { vi,  beforeEach, describe, expect, it } from "vitest";
import { getPlus, plusAvatarImage, setPlus } from "./subscription";
import { getGuestBalance } from "./guest-collection";

describe("local Zenkai+ test state", () => {
  beforeEach(() => localStorage.clear());

  it("isolates accounts and does not credit a connected player in local guest currency", () => {
    setPlus("alice", false, { active: true });
    setPlus("alice", false, { avatar: "goku" });
    expect(getPlus("alice", false)).toEqual({ active: true, avatar: "goku" });
    expect(getPlus("bob", false)).toEqual({ active: false, avatar: null });
    expect(getGuestBalance()).toBe(500);
    setPlus("alice", false, { active: false });
    expect(getPlus("alice", false).avatar).toBe("goku");
  });

  it("rejects avatar selection when inactive or unknown", () => {
    expect(() => setPlus("alice", false, { avatar: "goku" })).toThrow();
    setPlus("alice", false, { active: true });
    expect(() => setPlus("alice", false, { avatar: "invalid" })).toThrow();
  });

  it("uses exclusive Transcendance portraits without the catalog", () => {
    expect(plusAvatarImage("gojo", [])).toBe("/gojo%20satoru.webp");
    expect(plusAvatarImage("kirua", [])).toBe("/kirua.jpg");
    expect(plusAvatarImage("firefly", [])).toBeUndefined();
    expect(plusAvatarImage("unknown", [])).toBeUndefined();
  });
});

describe("subscription tier isolation", () => {
  beforeEach(() => localStorage.clear());

  it("isolates tiers between accounts", () => {
    setPlus("alice", false, { tier: "premium" });
    setPlus("bob", false, { tier: "ultimate" });
    expect(getPlus("alice", false)).toMatchObject({
      active: true, tier: "premium",
    });
    expect(getPlus("bob", false)).toMatchObject({
      active: true, tier: "ultimate",
    });
    expect(getGuestBalance()).toBe(500);
  });

  it("preserves the avatar when changing tiers", () => {
    setPlus("alice", false, { active: true });
    setPlus("alice", false, { avatar: "goku" });
    setPlus("alice", false, { tier: "ultimate" });
    expect(getPlus("alice", false).avatar).toBe("goku");
    setPlus("alice", false, { tier: "free" });
    expect(getPlus("alice", false)).toMatchObject({
      active: false, tier: "free", avatar: "goku",
    });
  });

  it("supports tier activation in guest mode", () => {
    expect(setPlus(null, true, { tier: "premium" })).toBe(600);
    expect(setPlus(null, true, { tier: "ultimate" })).toBe(400);
    expect(getGuestBalance()).toBe(1500);
  });
});

describe("exclusive subscription avatars", () => {
  beforeEach(() => localStorage.clear());

  it.each([true, false])("enforces avatar tiers (guest: %s)", guest => {
    const userId = guest ? null : "alice";

    expect(() => setPlus(userId, guest, { avatar: "goku" })).toThrow();

    setPlus(userId, guest, { tier: "plus" });
    setPlus(userId, guest, { avatar: "goku" });
    expect(() => setPlus(userId, guest, { avatar: "sasuke" })).toThrow();

    setPlus(userId, guest, { tier: "premium" });
    setPlus(userId, guest, { avatar: "sasuke" });
    expect(() => setPlus(userId, guest, { avatar: "jinwoo" })).toThrow();

    setPlus(userId, guest, { tier: "ultimate" });
    setPlus(userId, guest, { avatar: "jinwoo" });
    expect(getPlus(userId, guest).avatar).toBe("jinwoo");

    setPlus(userId, guest, { tier: "plus" });
    expect(() => setPlus(userId, guest, { avatar: "jinwoo" })).toThrow();
    expect(getPlus(userId, guest).avatar).toBe("jinwoo");

    setPlus(userId, guest, { tier: "ultimate" });
    expect(getPlus(userId, guest).avatar).toBe("jinwoo");
    expect(getGuestBalance()).toBe(guest ? 1500 : 500);
  });
});


 // Simulation des abonnements apres la beta.
 // Le verrou reel reste actif dans le code de production.
vi.mock("@/lib/subscription-policy", () => ({
  SUBSCRIPTIONS_ENABLED: true,
}));
