
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: "11111111-1111-4111-8111-111111111111" as string | null,
  rpc: vi.fn(),
  getSession: vi.fn(),
  saveProfile: vi.fn(),
  appearanceLevel: 1,
  appearanceError: false,
  mangaOwned: false,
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

vi.mock("@/lib/manga-chapters-gate", () => ({ mangaChaptersEnabled: true, mangaApotheoseEnabled: true, mangaEterniteEnabled: true }));
vi.mock("@/lib/manga.beta2", async importOriginal => {
  const original = await importOriginal<typeof import("@/lib/manga.beta2")>();
  const { MANGA_METADATA, MANGA_EVEIL_METADATA, MANGA_APOTHEOSE_METADATA, MANGA_ETERNITE_METADATA } = await import("@/lib/manga-metadata");
  const chapter = (card: (typeof MANGA_METADATA)[number]) => ({ enabled: true, rank: 4, cards: [{ card, issued: 1, serial: mocks.mangaOwned ? 1 : null, packs: ["shonen"] }] });
  return { ...original, readMangaCatalogue: async () => ({ ...chapter(MANGA_METADATA[0]!), eveil: chapter(MANGA_EVEIL_METADATA[0]!), apotheose: chapter(MANGA_APOTHEOSE_METADATA[0]!), eternite: { ...chapter(MANGA_ETERNITE_METADATA[0]!), cards: [...chapter(MANGA_ETERNITE_METADATA[0]!).cards, { card: MANGA_ETERNITE_METADATA[1]!, issued: 0, serial: null, packs: ["shonen"] }] } }) };
});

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
    serverUsername: "Alice",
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
  mocks.appearanceLevel = 1;
  mocks.appearanceError = false;
  mocks.mangaOwned = false;
  mocks.saveProfile.mockImplementation(async (_id, settings) => settings);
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
    if (name === "renaissance_profile_level_v5") {
      return mocks.appearanceError
        ? { data: null, error: new Error("Niveau indisponible") }
        : { data: { level: 1, effective_level: mocks.appearanceLevel }, error: null };
    }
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

  it("conserve les récompenses permanentes avec un niveau réel de 1", async () => {
    mocks.appearanceLevel = 350;
    mount();
    await openProfile();
    expect(screen.getByText("12 / 12 emplacements disponibles")).toBeVisible();
    const frame = screen.getByRole("combobox", { name: "Cadre d'avatar" });
    expect(within(frame).getByRole("option", { name: /Cadre Ultime/ })).toBeEnabled();
    expect(within(frame).getByRole("option", { name: /Arc-en-Ciel Transcendance/i })).toBeDisabled();
    expect(mocks.rpc).toHaveBeenCalledWith("renaissance_profile_level_v5");
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it("previsualise les cinq auras autour du cadre et sauvegarde uniquement le choix", async () => {
    mocks.appearanceLevel = 350;
    mount();
    await openProfile();
    const select = screen.getByRole("combobox", { name: "Aura" });
    expect(document.querySelector(".profile-progression-aura")).toBeNull();
    for (const id of ["aura_profil", "aura_cosmique", "aura_astrale", "aura_divine", "aura_ultime"]) {
      fireEvent.change(select, { target: { value: id } });
      const wrapper = document.querySelector(".profile-progression-avatar--aura");
      expect(wrapper?.querySelector(`.profile-aura-${id} .profile-aura-rim`)).toBeTruthy();
      expect(wrapper?.querySelector(".profile-frame-steel .profile-frame-image")).toBeTruthy();
    }
    fireEvent.change(select, { target: { value: "" } });
    expect(document.querySelector(".profile-progression-avatar--aura")).toBeNull();
    expect(document.querySelector(".profile-progression-aura")).toBeNull();
    fireEvent.change(select, { target: { value: "aura_cosmique" } });
    expect(mocks.saveProfile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledWith(USER, expect.objectContaining({ equippedCosmetics: { aura: "aura_cosmique" }, avatarFrame: "steel" })));
  });

  it("propose les huit auras gratuites au niveau 1 et sauvegarde le choix", async () => {
    mount();
    await openProfile();
    const select = screen.getByRole("combobox", { name: "Aura" });
    const free = select.querySelectorAll('optgroup[label="Auras personnages · Gratuites"] option');
    expect(free).toHaveLength(8);
    for (const option of free) {
      expect(option).toBeEnabled();
      const id = (option as HTMLOptionElement).value;
      fireEvent.change(select, { target: { value: id } });
      expect(select).toHaveValue(id);
      expect(document.querySelector(`.profile-aura-${id}`)).toBeTruthy();
      expect(document.querySelector(".profile-frame-steel .profile-frame-image")).toBeTruthy();
    }
    expect(within(select).getByRole("option", { name: /Aura Cosmique/ })).toBeDisabled();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledWith(USER, expect.objectContaining({ equippedCosmetics: { aura: "aura_katsuki_explosion" }, avatarFrame: "steel" })));
  });

  it("ne propose pas d'enregistrement lorsque le niveau d'apparence est indisponible", async () => {
    mocks.appearanceError = true;
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    expect(await screen.findByText("Collection ou progression serveur indisponible. Vérifie ta connexion.")).toBeVisible();
    expect(screen.queryByText("12 / 12 emplacements disponibles")).toBeNull();
    expect(mocks.saveProfile).not.toHaveBeenCalled();
  });

  it("expose les Manga possédées des quatre chapitres, sans les proposer comme avatars", async () => {
    mocks.mangaOwned = true;
    mount();
    await openProfile();
    fireEvent.click(screen.getByRole("button", { name: "Modifier emplacement 1" }));
    const selector = within(await screen.findByRole("dialog", { name: "Choisir une carte pour la vitrine" }));
    const { MANGA_METADATA, MANGA_EVEIL_METADATA, MANGA_APOTHEOSE_METADATA, MANGA_ETERNITE_METADATA } = await import("@/lib/manga-metadata");
    for (const card of [MANGA_METADATA[0]!, MANGA_EVEIL_METADATA[0]!, MANGA_APOTHEOSE_METADATA[0]!, MANGA_ETERNITE_METADATA[0]!]) {
      expect(await selector.findByRole("button", { name: new RegExp(card.name) })).toBeVisible();
    }
    expect(selector.queryByRole("button", { name: new RegExp(MANGA_ETERNITE_METADATA[1]!.name) })).toBeNull();
    fireEvent.click(selector.getByRole("button", { name: new RegExp(MANGA_ETERNITE_METADATA[0]!.name) }));
    expect(await screen.findByRole("button", { name: `Agrandir ${MANGA_ETERNITE_METADATA[0]!.name}` })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    await waitFor(() => expect(mocks.saveProfile).toHaveBeenCalledWith(USER, expect.objectContaining({ showcaseCardIds: [MANGA_ETERNITE_METADATA[0]!.id, ...Array(7).fill(null)], avatarCardId: null })));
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
