
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: "11111111-1111-4111-8111-111111111111" as string | null,
  rpc: vi.fn(),
  getSession: vi.fn(),
  saveProfile: vi.fn(),
  cards: [
    {
      id: "test-naruto",
      name: "Naruto Uzumaki",
      series: "Naruto",
      rarity: "mythique",
      title: "",
      description: "",
      sort_order: 0,
      image_url: "https://example.invalid/naruto.webp",
    },
  ],
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    ready: true,
    guest: false,
    session: mocks.userId
      ? { user: { id: mocks.userId } }
      : null,
  }),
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

vi.mock("@/lib/queries", () => ({
  cardsQuery: {
    queryKey: ["cards"],
    queryFn: async () => mocks.cards,
  },
  collectionQuery: (id: string) => ({
    queryKey: ["collection", id],
    queryFn: async () => [],
  }),
}));

vi.mock("@/lib/profile-settings.beta2", () => ({
  profileSettingsQuery: (id: string) => ({
    queryKey: ["profile-settings", id],
    queryFn: async () => ({
      bio: "",
      avatarCardId: null,
      avatarFrame: "steel",
      showcaseCardIds: Array(8).fill(null),
      equippedCosmetics: {},
      customBanner: null,
      equippedTitle: "Novice Zenkai",
      banner: "solar",
    }),
  }),
  saveBeta2Profile: mocks.saveProfile,
}));

vi.mock("@/hooks/use-player-profile-username", () => ({
  usePlayerProfileUsername: () => ({
    username: "Alice",
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/hooks/use-level", () => ({
  useLevel: () => ({
    level: 1,
    xp: 0,
    progress: 0,
    required: 100,
    error: false,
  }),
}));

vi.mock("@/hooks/use-secret-quests", () => ({
  useSecretQuests: () => ({
    state: {
      unlocked: [],
      claimed: [],
      recycled: 0,
    },
    error: false,
  }),
}));

vi.mock("@/lib/secrets.beta2", () => ({
  readBeta2ProfileAlbums: async () => [],
}));

vi.mock("@/lib/advent.beta2", () => ({
  adventStateQuery: (id: string) => ({
    queryKey: ["advent", id],
    queryFn: async () => ({ cosmetics: [] }),
  }),
}));

vi.mock("@/lib/dai-banners.beta2", () => ({
  daiBannerStateQuery: (id: string) => ({
    queryKey: ["dai-banners", id],
    queryFn: async () => [],
  }),
}));

vi.mock("@/components/Beta2AccountSettings", () => ({
  Beta2AccountSettings: () => null,
}));

vi.mock("@/components/AnimeCard", () => ({
  AnimeCard: ({ card }: { card: { name: string } }) => (
    <div>{card.name}</div>
  ),
  displayRarity: (card: { rarity: string }) => card.rarity,
  resolveCardIllustration: (card: { image_url: string }) =>
    card.image_url,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

let PlayerProfileDialog:
  typeof import("./PlayerProfile").PlayerProfileDialog;

let client: QueryClient;
let stored: Set<string>;

const USER = "11111111-1111-4111-8111-111111111111";

beforeAll(async () => {
  vi.stubEnv("MODE", "beta2");
  ({ PlayerProfileDialog } = await import("./PlayerProfile"));
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();

  mocks.userId = USER;
  stored = new Set();

  mocks.getSession.mockImplementation(async () => ({
    data: {
      session: mocks.userId
        ? { user: { id: mocks.userId } }
        : null,
    },
    error: null,
  }));

  mocks.rpc.mockImplementation(async (
    name: string,
    args?: { _card_id: string; _wanted: boolean },
  ) => {
    if (name === "list_card_wishlist") {
      return { data: [...stored], error: null };
    }

    if (name === "set_card_wishlist" && args) {
      if (args._wanted) stored.add(args._card_id);
      else stored.delete(args._card_id);

      return { data: args._wanted, error: null };
    }

    throw new Error(`RPC inattendue : ${name}`);
  });

  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

afterAll(() => {
  vi.unstubAllEnvs();
});

function mount() {
  return render(
    <QueryClientProvider client={client}>
      <PlayerProfileDialog />
    </QueryClientProvider>,
  );
}

async function openProfile() {
  fireEvent.click(screen.getByRole("button", {
    name: "Profil",
  }));

  return screen.findByRole("region", {
    name: "Ma liste d'envies",
  });
}

describe("Wishlist dans le profil personnel Beta 2", () => {
  it("affiche la liste dans le véritable profil personnel", async () => {
    mount();

    const section = await openProfile();

    expect(await within(section).findByRole("button", {
      name: "Ajouter une carte",
    })).toBeEnabled();

    expect(screen.getByText(
      "Collection synchronisée avec ton compte"
    )).toBeTruthy();

    expect(section.closest("form")).toBeNull();

    expect(mocks.rpc).toHaveBeenCalledWith(
      "list_card_wishlist"
    );
  });

  it("ajoute une carte sans enregistrer le profil", async () => {
    mount();

    const section = await openProfile();

    fireEvent.click(await within(section).findByRole("button", {
      name: "Ajouter une carte",
    }));

    fireEvent.click(await within(section).findByRole("button", {
      name: "Ajouter Naruto Uzumaki",
    }));

    await waitFor(() => {
      expect(stored.has("test-naruto")).toBe(true);
    });

    expect(mocks.rpc).toHaveBeenCalledWith(
      "set_card_wishlist",
      {
        _card_id: "test-naruto",
        _wanted: true,
      }
    );

    expect(mocks.saveProfile).not.toHaveBeenCalled();

    expect(screen.getByRole("dialog", {
      name: "Profil du joueur",
    })).toBeTruthy();
  });

  it("retire une carte sans enregistrer le profil", async () => {
    stored.add("test-naruto");
    mount();

    const section = await openProfile();

    fireEvent.click(await within(section).findByRole("button", {
      name: "Retirer Naruto Uzumaki",
    }));

    await waitFor(() => {
      expect(stored.has("test-naruto")).toBe(false);
    });

    expect(mocks.rpc).toHaveBeenCalledWith(
      "set_card_wishlist",
      {
        _card_id: "test-naruto",
        _wanted: false,
      }
    );

    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it("retrouve les cartes après réouverture du profil", async () => {
    stored.add("test-naruto");

    const view = mount();
    const first = await openProfile();

    expect(await within(first).findByRole("button", {
      name: "Retirer Naruto Uzumaki",
    })).toBeTruthy();

    view.unmount();
    client.clear();

    mount();

    const second = await openProfile();

    expect(await within(second).findByRole("button", {
      name: "Retirer Naruto Uzumaki",
    })).toBeTruthy();

    expect(mocks.rpc.mock.calls.filter(
      ([name]) => name === "list_card_wishlist"
    ).length).toBeGreaterThanOrEqual(2);
  });

  it("ne charge aucune Wishlist sans compte connecté", async () => {
    mocks.userId = null;
    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Chargement du profil…");

    expect(screen.queryByRole("region", {
      name: "Ma liste d'envies",
    })).toBeNull();

    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
