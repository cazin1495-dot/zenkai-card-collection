import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  getSession: vi.fn(),
  list: vi.fn(),
  viewer: "00000000-0000-4000-8000-000000000001",
  friend: "00000000-0000-4000-8000-000000000002",
  pending: "00000000-0000-4000-8000-000000000003",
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

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    session: { user: { id: mocks.viewer } },
    guest: false,
    ready: true,
  }),
}));

vi.mock("@/hooks/use-profile-avatar", () => ({
  useProfileAvatar: () => undefined,
}));

vi.mock("@/hooks/use-player-profile-username", () => ({
  usePlayerProfileUsername: () => ({
    username: "Alice",
    isError: false,
  }),
}));

vi.mock("@/hooks/use-zenkai-plus", () => ({
  useZenkaiPlus: () => ({ state: null }),
}));

vi.mock("@/hooks/use-subscription-username-color", () => ({
  useSubscriptionUsernameColor: () => undefined,
}));

vi.mock("@/lib/queries", () => ({
  cardsQuery: {
    queryKey: ["cards"],
    queryFn: async () => [
      {
        id: "al-246",
        name: "Goku",
        series: "Dragon Ball",
        rarity: "mythique",
        title: "",
        image_url: "https://example.invalid/goku.webp",
      },
    ],
  },
}));

vi.mock("@/components/AnimeCard", () => ({
  displayRarity: (card: { rarity: string }) =>
    card.rarity,

  resolveCardIllustration: (card: { image_url: string }) =>
    card.image_url,

  AnimeCard: ({
    card,
    transcended,
  }: {
    card: { name: string };
    transcended?: boolean;
  }) => (
    <div data-testid="showcase-card">
      {card.name}
      {transcended ? " Transcendance" : ""}
    </div>
  ),
}));

vi.mock("@/lib/friendships", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/friendships")>(),
  friendshipsQuery: (id: string) => ({
    queryKey: ["friendships", id],
    queryFn: mocks.list,
  }),
}));

let FriendsPage:
  typeof import("./-friends-page").FriendsPage;

let friendProfileQuery:
  typeof import("@/lib/friend-profile.beta2").friendProfileQuery;

let client: QueryClient | undefined;

const avatar = "https://example.invalid/avatar.webp";

const profile = {
  user_id: mocks.friend,
  username: "Bob",
  level: 12,
  effective_level: 12,
  bio: "Bienvenue sur mon profil.",
  avatar_url: avatar,
  avatar_card_id: "al-246",
  avatar_transcended: false,
  avatar_frame: "imperial",
  equipped_title: "Collectionneur",
  banner: "cosmic",
  equipped_cosmetics: {},
  custom_banner: null,
  showcase: [
    { card_id: "al-246", transcended: true },
    ...Array.from({ length: 7 }, () => null),
  ],
  collection_count: 84,
};

beforeAll(async () => {
  vi.stubEnv("MODE", "beta2");

  FriendsPage =
    (await import("./-friends-page")).FriendsPage;

  friendProfileQuery =
    (await import("@/lib/friend-profile.beta2"))
      .friendProfileQuery;
});

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getSession.mockResolvedValue({
    data: {
      session: { user: { id: mocks.viewer } },
    },
    error: null,
  });

  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === "get_friend_profile_v6") {
      return {
        data: profile,
        error: null,
      };
    }

    if (name === "get_friend_wishlist") {
      return {
        data: ["al-246"],
        error: null,
      };
    }

    throw new Error(`RPC inattendue : ${name}`);
  });

  mocks.list.mockResolvedValue([
    {
      id: "accepted",
      requester_id: mocks.viewer,
      addressee_id: mocks.friend,
      requester_username: "Alice",
      addressee_username: "Bob",
      status: "accepted",
      created_at: "2026-12-06T12:00:00Z",
      other_avatar_url: avatar,
    },
    {
      id: "pending",
      requester_id: mocks.pending,
      addressee_id: mocks.viewer,
      requester_username: "Carol",
      addressee_username: "Alice",
      status: "pending",
      created_at: "2026-12-06T12:00:00Z",
      other_avatar_url: null,
    },
  ]);
});

afterEach(() => {
  cleanup();
  client?.clear();
  client = undefined;
});

afterAll(() => {
  vi.unstubAllEnvs();
});

function newClient() {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return client;
}

function showPage() {
  const root = createRootRoute();

  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: "/friends",
        component: FriendsPage,
      }),
      createRoute({
        getParentRoute: () => root,
        path: "/echanges",
        validateSearch: (s: Record<string, unknown>) => ({
          pseudo: typeof s["pseudo"] === "string"
            ? s["pseudo"] : "",
        }),
        component: () => null,
      }),
      createRoute({
        getParentRoute: () => root,
        path: "/auth",
        component: () => null,
      }),
    ]),
    history: createMemoryHistory({
      initialEntries: ["/friends"],
    }),
  });

  const cache = newClient();

  render(
    <QueryClientProvider client={cache}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );

  return cache;
}

async function openProfile() {
  const button = await screen.findByRole("button", {
    name: "Voir le profil de Bob",
  });

  fireEvent.click(button);

  await screen.findByText(profile.bio);

  return screen.getByRole("dialog");
}

describe("Consultation des profils amis Beta 2", () => {
  it('charge uniquement le profil des amis acceptes sans ouvrir le dialogue', async () => {
    showPage();

    await screen.findByText('Carol');

    await screen.findByRole('button', {
      name: 'Voir le profil de Bob',
    });

    await waitFor(() => {
      expect(mocks.rpc).toHaveBeenCalledWith(
        'get_friend_profile_v6',
        { _friend_id: mocks.friend }
      );
    });

    expect(mocks.rpc).toHaveBeenCalledTimes(1);

    expect(mocks.rpc).not.toHaveBeenCalledWith(
      'get_friend_profile_v6',
      { _friend_id: mocks.pending }
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(profile.bio)).toBeNull();
  });

  it("ouvre le profil en cliquant sur le pseudo", async () => {
    showPage();

    const button = await screen.findByRole("button", {
      name: "Voir le profil de Bob",
    });

    fireEvent.click(within(button).getByText("Bob"));

    expect(await screen.findByText(profile.bio))
      .toBeVisible();

    expect(mocks.rpc).toHaveBeenCalledWith(
      "get_friend_profile_v6",
      { _friend_id: mocks.friend },
    );
  });

  it("ouvre le profil en cliquant sur l avatar", async () => {
    showPage();

    const button = await screen.findByRole("button", {
      name: "Voir le profil de Bob",
    });

    const image = button.querySelector("img");

    if (!image) throw new Error("Avatar absent");

    fireEvent.click(image);

    expect(await screen.findByText(profile.bio))
      .toBeVisible();
  });

  it("affiche un profil personnalise en lecture seule", async () => {
    showPage();

    const dialog = within(await openProfile());

    expect(dialog.getByText("Collectionneur")).toBeVisible();
    expect(dialog.getByText("12")).toBeVisible();
    expect(dialog.getByText("84")).toBeVisible();

    expect(await dialog.findByTestId("showcase-card"))
      .toHaveTextContent("Goku Transcendance");

    expect(dialog.getAllByText("Emplacement libre"))
      .toHaveLength(7);

    const wishlist = within(
      await dialog.findByRole("region", {
        name: "Liste d'envies de ton ami",
      })
    );

    expect(await wishlist.findByText("Goku"))
      .toBeVisible();

    expect(wishlist.getByRole("textbox", {
      name: "Rechercher une carte",
    })).toBeVisible();

    expect(dialog.getAllByRole("textbox"))
      .toHaveLength(1);

    expect(wishlist.queryByRole("button", {
      name: /ajouter|retirer|modifier|enregistrer/i,
    })).toBeNull();

    expect(mocks.rpc).toHaveBeenCalledWith(
      "get_friend_wishlist",
      { _friend_id: mocks.friend },
    );

    expect(dialog.queryByRole("button", {
      name: /modifier|enregistrer|changer|retirer/i,
    })).toBeNull();
  });

  it("affiche une vitrine mixte avec le numéro de série Manga réel", async () => {
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "get_friend_profile_v6") return { data: { ...profile, showcase: [profile.showcase[0], { card_id: "manga-01-tengen", transcended: false, manga: { serial: 7, supply_limit: 100 } }, ...Array(6).fill(null)] }, error: null };
      if (name === "get_friend_wishlist") return { data: [], error: null };
      throw new Error(`RPC inattendue : ${name}`);
    });
    showPage();
    const dialog = within(await openProfile());
    expect(await dialog.findByTestId("showcase-card")).toHaveTextContent("Goku Transcendance");
    expect(await dialog.findByRole("button", { name: "Agrandir Tengen Uzui" })).toBeVisible();
    expect(dialog.getByText("007 / 100")).toBeVisible();
    expect(dialog.getAllByText("Emplacement libre")).toHaveLength(6);
  });

  it("refuse les numéros de série Manga incohérents", async () => {
    const { friendProfileSchema } = await import("@/lib/friend-profile.beta2");
    expect(friendProfileSchema.safeParse({ ...profile, showcase: [{ card_id: "manga-01-tengen", transcended: false, manga: { serial: 101, supply_limit: 100 } }] }).success).toBe(false);
    expect(friendProfileSchema.safeParse({ ...profile, showcase: [{ card_id: "manga-01-tengen", transcended: false, manga: { serial: 1, supply_limit: 30 } }] }).success).toBe(false);
  });

  it("conserve la vitrine et les cosmétiques d'un ami après Renaissance", async () => {
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "get_friend_profile_v6") return { data: {
        ...profile, level: 1, effective_level: 350,
        equipped_cosmetics: { frame: "cadre_ultime", aura: "aura_ultime", banner: "banniere_zenkai_ultime" },
      }, error: null };
      if (name === "get_friend_wishlist") return { data: [], error: null };
      throw new Error(`RPC inattendue : ${name}`);
    });
    showPage();
    const button = await screen.findByRole("button", { name: "Voir le profil de Bob" });
    await waitFor(() => {
      expect(button.querySelector(".profile-frame-cadre_ultime")).not.toBeNull();
      expect(button.closest("article")).toHaveClass("profile-banner-banniere_zenkai_ultime");
    });
    const panel = await openProfile();
    const dialog = within(panel);
    expect(dialog.getByText("1", { exact: true })).toBeVisible();
    expect(dialog.getAllByText("Emplacement libre")).toHaveLength(11);
    expect(panel.querySelector(".profile-frame-cadre_ultime")).not.toBeNull();
    const auraWrapper = panel.querySelector(".profile-progression-avatar--aura");
    expect(auraWrapper?.querySelector(".profile-aura-aura_ultime .profile-aura-rim")).toBeTruthy();
    expect(auraWrapper?.querySelector(".profile-frame-cadre_ultime .profile-frame-image")).toBeTruthy();
    expect(button.querySelector(".profile-progression-aura")).toBeNull();
    expect(panel.querySelector(".profile-banner-banniere_zenkai_ultime")).not.toBeNull();
  });

  it("reserve les profils aux amis acceptes", async () => {
    showPage();

    await screen.findByText("Carol");

    expect(screen.queryByRole("button", {
      name: "Voir le profil de Carol",
    })).toBeNull();

    expect(screen.getByRole("button", {
      name: "Accepter Carol",
    })).toBeVisible();

    expect(screen.getByRole("link", {
      name: "Échanger",
    })).toBeVisible();
  });

  it("masque un profil lorsque son acces est retire", async () => {
    const cache = showPage();

    await openProfile();

    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "42501",
        message: "Profil indisponible",
      },
    });

    await act(async () => {
      await cache.invalidateQueries({
        queryKey: [
          "beta2-friend-profile",
          mocks.viewer,
          mocks.friend,
        ],
      });
    });

    await waitFor(() => {
      expect(screen.queryByText(profile.bio)).toBeNull();
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ce profil est indisponible"
    );
  });

  it("interdit une lecture avec une session incorrecte", async () => {
    mocks.getSession.mockResolvedValue({
      data: {
        session: { user: { id: mocks.pending } },
      },
      error: null,
    });

    await expect(
      newClient().fetchQuery(
        friendProfileQuery(mocks.viewer, mocks.friend)
      )
    ).rejects.toThrow("Session indisponible");

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejette un niveau d'apparence intermédiaire ou supérieur au maximum", async () => {
    const cache = newClient();
    for (const effective_level of [0, 100, 351]) {
      mocks.rpc.mockResolvedValue({ data: { ...profile, effective_level }, error: null });
      await expect(cache.fetchQuery(friendProfileQuery(mocks.viewer, mocks.friend))).rejects.toThrow();
    }
  });

  it("rejette un changement de session après la lecture", async () => {
    mocks.getSession.mockResolvedValueOnce({ data: { session: { user: { id: mocks.viewer } } }, error: null });
    mocks.getSession.mockResolvedValueOnce({ data: { session: { user: { id: mocks.pending } } }, error: null });
    await expect(newClient().fetchQuery(friendProfileQuery(mocks.viewer, mocks.friend))).rejects.toThrow("Session indisponible");
  });

  it("rejette un profil contenant des donnees privees", async () => {
    mocks.rpc.mockResolvedValue({
      data: { ...profile, coins: 9999 },
      error: null,
    });

    await expect(
      newClient().fetchQuery(
        friendProfileQuery(mocks.viewer, mocks.friend)
      )
    ).rejects.toThrow();
  });

  it("rejette un profil qui ne correspond pas au joueur", async () => {
    mocks.rpc.mockResolvedValue({
      data: { ...profile, user_id: mocks.pending },
      error: null,
    });

    await expect(
      newClient().fetchQuery(
        friendProfileQuery(mocks.viewer, mocks.friend)
      )
    ).rejects.toThrow("Profil incorrect");
  });
});