import { QueryClient } from "@tanstack/react-query";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { cardArt } from "./cards";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({
    rpc: mocks.rpc,
    auth: { getSession: mocks.getSession },
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {},
}));

let friendshipsQuery:
  typeof import("./friendships").friendshipsQuery;

const USER = "alice";

const base = {
  id: "friendship",
  requester_id: "bob",
  addressee_id: USER,
  status: "accepted",
  created_at: "2026-12-06T12:00:00Z",
  requester_username: "Bob",
  addressee_username: "Alice",
};

const original = "https://example.invalid/avatar.webp";

beforeAll(async () => {
  vi.stubEnv("MODE", "beta2");
  friendshipsQuery =
    (await import("./friendships")).friendshipsQuery;
});

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getSession.mockResolvedValue({
    data: { session: { user: { id: USER } } },
    error: null,
  });
});

afterAll(() => {
  vi.unstubAllEnvs();
});

async function loadAvatar(
  cardId: string | null,
  image: string | null,
  transcended: boolean,
) {
  mocks.rpc.mockResolvedValue({
    data: [{
      ...base,
      other_avatar_card_id: cardId,
      other_avatar_url: image,
      other_avatar_transcended: transcended,
    }],
    error: null,
  });

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  try {
    const rows = await client.fetchQuery(friendshipsQuery(USER));
    return rows[0]?.other_avatar_url;
  } finally {
    client.clear();
  }
}

describe("Avatars amis Beta 2", () => {
  it("conserve un portrait classique", async () => {
    expect(await loadAvatar("al-30", original, false))
      .toBe(original);

    expect(mocks.rpc).toHaveBeenCalledWith(
      "list_friendships_with_avatars"
    );
  });

  it("affiche Gon adulte", async () => {
    expect(await loadAvatar("al-30", original, true))
      .toBe("/gon%20adulte.webp");
  });

  it("affiche Goku Ultra Instinct", async () => {
    const expected = cardArt({
      id: "al-246",
      image_url: original,
    }, true);

    expect(expected).not.toBe(original);

    expect(await loadAvatar("al-246", original, true))
      .toBe(expected);
  });

  it("conserve le secours sans avatar", async () => {
    expect(await loadAvatar(null, null, false))
      .toBeNull();
  });

  it("interdit une lecture avec une session incorrecte", async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: "other" } } },
      error: null,
    });

    await expect(loadAvatar("al-30", original, false))
      .rejects.toThrow("Session joueur indisponible");

    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
