import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({
    rpc: mocks.rpc,
    auth: {
      getSession: mocks.getSession,
    },
  }),
}));

import {
  listCardWishlist,
  setCardWishlist,
  getFriendWishlist,
  wishlistKey,
  friendWishlistKey,
  wishlistQuery,
  friendWishlistQuery,
} from "./wishlist.beta2";

const USER = "11111111-1111-4111-8111-111111111111";
const FRIEND = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";

describe("Beta2 card wishlist", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: { id: USER },
        },
      },
      error: null,
    });

    mocks.rpc.mockResolvedValue({
      data: [],
      error: null,
    });
  });

  it("loads an empty wishlist", async () => {
    expect(await listCardWishlist(USER)).toEqual([]);

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "list_card_wishlist"
    );
  });

  it("loads cards without changing their identifiers", async () => {
    const ids = [
      "al-123",
      "duo-naruto-sasuke",
      "naruto-baryon-transcendance",
    ];

    mocks.rpc.mockResolvedValue({
      data: ids,
      error: null,
    });

    expect(await listCardWishlist(USER)).toEqual(ids);
  });

  it("adds a card", async () => {
    mocks.rpc.mockResolvedValue({
      data: true,
      error: null,
    });

    expect(
      await setCardWishlist(USER, "al-123", true)
    ).toBe(true);

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "set_card_wishlist",
      {
        _card_id: "al-123",
        _wanted: true,
      }
    );
  });

  it("removes a card", async () => {
    mocks.rpc.mockResolvedValue({
      data: false,
      error: null,
    });

    expect(
      await setCardWishlist(USER, "al-123", false)
    ).toBe(false);

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "set_card_wishlist",
      {
        _card_id: "al-123",
        _wanted: false,
      }
    );
  });

  it("rejects duplicate card identifiers", async () => {
    mocks.rpc.mockResolvedValue({
      data: ["al-123", "al-123"],
      error: null,
    });

    await expect(
      listCardWishlist(USER)
    ).rejects.toThrow();
  });

  it.each([
    { data: null },
    { data: {} },
    { data: "al-123" },
    { data: [123] },
    { data: [""] },
    { data: ["   "] },
    { data: [" al-123"] },
  ])("rejects malformed wishlist data: %j", async ({ data }) => {
    mocks.rpc.mockResolvedValue({
      data,
      error: null,
    });

    await expect(
      listCardWishlist(USER)
    ).rejects.toThrow();
  });

  it.each(["", " ", " al-123", "al-123 "])(
    "rejects invalid card identifiers: %j",
    async (cardId) => {
      await expect(
        setCardWishlist(USER, cardId, true)
      ).rejects.toThrow();

      expect(mocks.rpc).not.toHaveBeenCalled();
    }
  );

  it("rejects an unconfirmed modification", async () => {
    mocks.rpc.mockResolvedValue({
      data: false,
      error: null,
    });

    await expect(
      setCardWishlist(USER, "al-123", true)
    ).rejects.toThrow("Modification non confirmee.");
  });

  it("rejects a malformed modification response", async () => {
    mocks.rpc.mockResolvedValue({
      data: "true",
      error: null,
    });

    await expect(
      setCardWishlist(USER, "al-123", true)
    ).rejects.toThrow();
  });

  it("rejects unauthenticated access", async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });

    await expect(
      listCardWishlist(USER)
    ).rejects.toThrow("Session indisponible.");

    await expect(
      setCardWishlist(USER, "al-123", true)
    ).rejects.toThrow("Session indisponible.");

    await expect(
      getFriendWishlist(USER, FRIEND)
    ).rejects.toThrow("Session indisponible.");

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects a different authenticated player", async () => {
    await expect(
      listCardWishlist(OTHER)
    ).rejects.toThrow("Session indisponible.");

    await expect(
      setCardWishlist(OTHER, "al-123", true)
    ).rejects.toThrow("Session indisponible.");

    await expect(
      getFriendWishlist(OTHER, FRIEND)
    ).rejects.toThrow("Session indisponible.");

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects authentication errors", async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: null },
      error: new Error("Auth error"),
    });

    await expect(
      listCardWishlist(USER)
    ).rejects.toThrow("Session indisponible.");

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects an invalid player identifier", async () => {
    await expect(
      listCardWishlist("invalid")
    ).rejects.toThrow();

    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("loads a friend's wishlist", async () => {
    mocks.rpc.mockResolvedValue({
      data: ["al-456"],
      error: null,
    });

    expect(
      await getFriendWishlist(USER, FRIEND)
    ).toEqual(["al-456"]);

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "get_friend_wishlist",
      { _friend_id: FRIEND }
    );
  });

  it("rejects self-consultation through the friend RPC", async () => {
    await expect(
      getFriendWishlist(USER, USER)
    ).rejects.toThrow("Liste d'ami invalide.");

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects invalid friend identifiers", async () => {
    await expect(
      getFriendWishlist(USER, "invalid")
    ).rejects.toThrow();

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects malformed friend wishlist data", async () => {
    mocks.rpc.mockResolvedValue({
      data: ["al-456", "al-456"],
      error: null,
    });

    await expect(
      getFriendWishlist(USER, FRIEND)
    ).rejects.toThrow();
  });

  it("propagates denied friend access", async () => {
    const error = {
      code: "42501",
      message: "Liste indisponible",
    };

    mocks.rpc.mockResolvedValue({
      data: null,
      error,
    });

    await expect(
      getFriendWishlist(USER, FRIEND)
    ).rejects.toEqual(error);
  });

  it("propagates Supabase read errors", async () => {
    const error = new Error("Read failed");

    mocks.rpc.mockResolvedValue({
      data: null,
      error,
    });

    await expect(
      listCardWishlist(USER)
    ).rejects.toBe(error);
  });

  it("propagates Supabase write errors", async () => {
    const error = new Error("Write failed");

    mocks.rpc.mockResolvedValue({
      data: null,
      error,
    });

    await expect(
      setCardWishlist(USER, "al-123", true)
    ).rejects.toBe(error);
  });

  it("isolates personal and friend cache keys", () => {
    expect(wishlistKey(USER)).not.toEqual(
      wishlistKey(OTHER)
    );

    expect(friendWishlistKey(USER, FRIEND)).not.toEqual(
      friendWishlistKey(OTHER, FRIEND)
    );

    expect(friendWishlistKey(USER, FRIEND)).not.toEqual(
      friendWishlistKey(USER, OTHER)
    );

    expect(wishlistKey(USER)).not.toEqual(
      friendWishlistKey(USER, FRIEND)
    );
  });

  it("disables personal queries without a player", () => {
    expect(wishlistQuery("").enabled).toBe(false);
    expect(wishlistQuery(USER).enabled).toBe(true);
  });

  it("disables invalid friend query combinations", () => {
    expect(friendWishlistQuery("", FRIEND).enabled).toBe(false);
    expect(friendWishlistQuery(USER, "").enabled).toBe(false);
    expect(friendWishlistQuery(USER, USER).enabled).toBe(false);
    expect(friendWishlistQuery(USER, FRIEND).enabled).toBe(true);
  });

  it("uses isolated personal cache settings", () => {
    const query = wishlistQuery(USER);

    expect(query.queryKey).toEqual(wishlistKey(USER));
    expect(query.staleTime).toBe(0);
    expect(query.gcTime).toBe(0);
    expect(query.retry).toBe(false);
    expect(query.refetchOnWindowFocus).toBe(true);
  });

  it("refreshes friend lists every fifteen seconds", () => {
    const query = friendWishlistQuery(USER, FRIEND);

    expect(query.queryKey).toEqual(
      friendWishlistKey(USER, FRIEND)
    );

    expect(query.staleTime).toBe(0);
    expect(query.gcTime).toBe(0);
    expect(query.retry).toBe(false);
    expect(query.refetchOnWindowFocus).toBe(true);
    expect(query.refetchInterval).toBe(15000);
  });
});