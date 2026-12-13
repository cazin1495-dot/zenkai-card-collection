import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeCatalogCard, type Card } from "@/lib/cards";
import { CollectionPage } from "./-collection-page";

const fixtures = vi.hoisted(() => ({
  localOwned: true,
  catalogueState: "ready" as "ready" | "loading" | "error",
  freshCards: undefined as Card[] | undefined,
  readCache: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("@/lib/catalogue-display-cache", () => ({
  loadDisplayCatalogue: fixtures.readCache,
}));

const cards: Card[] = [
  {
    id: "common",
    name: "Common",
    rarity: "commune",
    title: "",
    description: "",
    sort_order: 0,
    category: "sport",
    popularity: 32000,
  },
  {
    id: "mythic",
    name: "Mythic",
    rarity: "mythique",
    title: "",
    description: "",
    sort_order: 1,
    category: "shonen",
  },
  {
    id: "rare",
    name: "Rare card",
    rarity: "rare",
    title: "",
    description: "",
    sort_order: 2,
    category: "sport",
  },
];
const copies = [
  {
    id: "1",
    card_id: "common",
    obtained_at: "2025-01-03T00:00:00Z",
    transcended: false,
    awaken_attempted: false,
  },
  {
    id: "2",
    card_id: "common",
    obtained_at: "2025-01-02T00:00:00Z",
    transcended: false,
    awaken_attempted: false,
  },
  {
    id: "3",
    card_id: "mythic",
    obtained_at: "2025-01-01T00:00:00Z",
    transcended: true,
    awaken_attempted: false,
  },
];

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ session: { user: { id: "user" } }, guest: false }),
}));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards"] },
  collectionQuery: () => ({ queryKey: ["collection"] }),
}));
vi.mock("@/lib/game", () => ({ gameQuery: () => ({ queryKey: ["game"] }) }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data:
      queryKey[0] === "cards"
        ? fixtures.catalogueState === "ready"
          ? fixtures.freshCards ?? cards
          : undefined
        : queryKey[0] === "collection" ||
          (queryKey[0] === "guest-collection" && fixtures.localOwned)
          ? copies
          : queryKey[0] === "guest-plus"
            ? { active: false }
            : undefined,
    isError: queryKey[0] === "cards" &&
      fixtures.catalogueState === "error",
    refetch: fixtures.refetch,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/components/Transcendance", () => ({
  InspectableCard: ({ card, transcended }: { card: Card; transcended?: boolean }) => (
    <div data-testid="collection-card">
      {card.name}
      {transcended ? " awakened" : ""}
    </div>
  ),
}));

vi.mock("@/components/CardZoom", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/CardZoom")>();
  return {
    ...original,
    ZoomableCollectionCard: ({
      card, transcended,
    }: React.ComponentProps<typeof original.ZoomableCollectionCard>) => (
      <div data-testid="collection-card">
        {card.name}
        {transcended ? " awakened" : ""}
      </div>
    ),
  };
});

describe("collection filters and sorting", () => {
  it('keeps duplicate forms separate and combines filters', () => {
    copies.push({ id: 'normal-mythic', card_id: 'mythic', obtained_at: '2025-01-01T00:00:00Z', transcended: false, awaken_attempted: false });
    try {
      localStorage.setItem('zenkai:favorite-cards', JSON.stringify(['common']));
      render(<CollectionPage />);
      const names = () => screen.queryAllByTestId('collection-card').map(element => element.textContent);
      fireEvent.click(screen.getByRole('button', { name: 'Doublons uniquement' }));
      expect(names()).toEqual(['Common']);
      fireEvent.click(screen.getByRole('button', { name: /Favoris uniquement/ }));
      expect(names()).toEqual(['Common']);
      fireEvent.click(screen.getByRole('button', { name: 'Rare 0' }));
      expect(names()).toEqual([]);
      fireEvent.click(screen.getByRole('button', { name: /^Toutes 3$/ }));
      expect(names()).toEqual(['Common']);
      const search = screen.getByPlaceholderText(/Rechercher par nom/);
      fireEvent.change(search, { target: { value: 'Common' } });
      expect(names()).toEqual(['Common']);
      fireEvent.change(search, { target: { value: 'Mythic' } });
      expect(names()).toEqual([]);
    } finally {
      copies.pop();
    }
  });

  it("filters duplicates and restores collection when disabled", () => {
    render(<CollectionPage />);
    const names = () => screen.queryAllByTestId("collection-card").map(element => element.textContent);
    const button = screen.getByRole("button", { name: "Doublons uniquement" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("checkbox", { name: "Afficher aussi les cartes non obtenues" }));
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(names()).toEqual(["Common"]);
    fireEvent.click(screen.getByRole("button", { name: "Shonen" }));
    expect(names()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Sport" }));
    expect(names()).toEqual(["Common"]);
    fireEvent.click(button);
    expect(names()).toEqual(["Common", "Rare card"]);
  });

   afterEach(() => {
    localStorage.removeItem("zenkai:favorite-cards");
    fixtures.localOwned = true;
    fixtures.catalogueState = "ready";
    fixtures.freshCards = undefined;
    fixtures.readCache.mockReset();
    fixtures.refetch.mockReset();
  });

  it("affiche les cartes possédées par défaut et le catalogue sur demande", () => {
    fixtures.localOwned = true;
    render(<CollectionPage />);
    const names = () => screen.getAllByTestId("collection-card").map((element) => element.textContent);
    expect(screen.getByLabelText("Trier la collection")).toHaveValue("owned-rarest");
    expect(names()).toEqual(["Mythic awakened", "Common"]);

    expect(screen.getByRole("checkbox", {
      name: "Afficher aussi les cartes non obtenues",
    })).not.toBeChecked();

    fireEvent.click(screen.getByRole("checkbox", {
      name: "Afficher aussi les cartes non obtenues",
    }));

    expect(names()).toEqual(["Mythic awakened", "Common", "Rare card"]);
    fireEvent.change(screen.getByLabelText("Trier la collection"), { target: { value: "rarest" } });
    expect(names()).toEqual(["Mythic awakened", "Rare card", "Common"]);
    fireEvent.change(screen.getByLabelText("Trier la collection"), { target: { value: "recent" } });
    expect(names()).toEqual(["Common", "Mythic awakened", "Rare card"]);
  });

    it("shows favorites and combines the favorites filter with pack and rarity", () => {
    localStorage.setItem("zenkai:favorite-cards", JSON.stringify(["common", "mythic"]));
    render(<CollectionPage />);
    expect(screen.getAllByRole("img", { name: "Carte favorite" })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "★ Favoris uniquement" }));
    expect(screen.getAllByTestId("collection-card").map((element) => element.textContent)).toEqual(["Mythic awakened", "Common"]);
    fireEvent.click(screen.getByRole("button", { name: "Sport" }));
    expect(screen.getAllByTestId("collection-card").map((element) => element.textContent)).toEqual(["Common"]);
    fireEvent.click(within(screen.getByRole("group", { name: "Filtrer par rareté" })).getByRole("button", { name: "Rare 0" }));
    expect(screen.queryAllByTestId("collection-card")).toHaveLength(0);
  });

     it("uses the effective rarity for local recycling when display rarity is overridden", () => {
    const nami = normalizeCatalogCard({
      id: "nami",
      name: "Nami",
      rarity: "rare",
      title: "",
      description: "",
      sort_order: 3,
      popularity: 100,
    });

    expect(nami.rarity).toBe("mythique");

    cards.push(nami);
    copies.push(
      { id: "nami-1", card_id: "nami", obtained_at: "2025-01-01", transcended: false, awaken_attempted: false },
      { id: "nami-2", card_id: "nami", obtained_at: "2025-01-02", transcended: false, awaken_attempted: false },
    );

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const copiesBefore = copies.length;
    const storageBefore = localStorage.getItem("zenkai_guest_collection");

    try {
      render(<CollectionPage />);

      const recycleButton = screen.getByRole("button", {
        name: /Recycler · \+492 Zen locaux/,
      });

      expect(recycleButton).toBeEnabled();

      fireEvent.click(recycleButton);

      expect(confirm).toHaveBeenCalledTimes(1);
      expect(confirm).toHaveBeenCalledWith(
        "Recycler un doublon de Nami pour 492 Zen locaux ?",
      );

      expect(copies).toHaveLength(copiesBefore);
      expect(localStorage.getItem("zenkai_guest_collection")).toBe(storageBefore);
    } finally {
      cards.pop();
      copies.splice(-2);
      confirm.mockRestore();
    }
  });
    it("sorts globally and combines rarity and pack filters with owned-form counts", () => {
    render(<CollectionPage />);
    const names = () =>
      screen.queryAllByTestId("collection-card").map((element) => element.textContent);
    const rarityFilters = within(screen.getByRole("group", { name: "Filtrer par rareté" }));
    expect(rarityFilters.getByRole("button", { name: "Toutes 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(rarityFilters.getByRole("button", { name: "Transcendance 1" })).toBeTruthy();
    expect(rarityFilters.getByRole("button", { name: "Mythique 0" })).toBeTruthy();
    expect(names()).toEqual(["Mythic awakened", "Common"]);

    expect(screen.getByRole("checkbox", {
      name: "Afficher aussi les cartes non obtenues",
    })).not.toBeChecked();

    fireEvent.click(screen.getByRole("checkbox", {
      name: "Afficher aussi les cartes non obtenues",
    }));

    expect(names()).toEqual(["Mythic awakened", "Common", "Rare card"]);
    fireEvent.change(screen.getByLabelText("Trier la collection"), { target: { value: "rarest" } });
    expect(names()).toEqual(["Mythic awakened", "Rare card", "Common"]);
    fireEvent.click(rarityFilters.getByRole("button", { name: "Transcendance 1" }));
    expect(names()).toEqual(["Mythic awakened"]);
    fireEvent.click(screen.getByRole("button", { name: "Sport" }));
    expect(names()).toEqual([]);
    expect(rarityFilters.getByRole("button", { name: "Transcendance 0" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(rarityFilters.getByRole("button", { name: "Toutes 1" }));
    expect(names()).toEqual(["Rare card", "Common"]);
  });

  it("keeps the Shonen collection filter restricted to the genre", () => {
    render(<CollectionPage />);
    fireEvent.click(screen.getByRole("button", { name: "Shonen" }));
    expect(screen.getAllByTestId("collection-card").map((element) => element.textContent)).toEqual(["Mythic awakened"]);
  });

  it("shows popularity and local estimates, and orders the catalogue by value", () => {
    render(<CollectionPage />);
    const common = screen.getByRole("button", { name: "Détails Common" }).parentElement!;
    expect(within(common).getByText("Populaire 🔥")).toBeTruthy();
    expect(within(common).getByText("Estimation locale : 15 Zen")).toBeTruthy();
    expect(within(common).getByText("Recyclage local : 6 Zen")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", {
      name: "Afficher aussi les cartes non obtenues",
    }));

    fireEvent.change(screen.getByLabelText("Trier la collection"), { target: { value: "value" } });
    expect(screen.getAllByTestId("collection-card").map((element) => element.textContent)).toEqual([
      "Mythic awakened", "Rare card", "Common",
    ]);
    expect(screen.getByText("Recyclage local : 0 Zen · non recyclable")).toBeTruthy();
  });
});

describe("Consultation depuis le cache IndexedDB", () => {
  const cachedCards: Card[] = cards.map(card =>
    card.id === "common"
      ? { ...card, name: "Common en cache", rarity: "rare" }
      : { ...card }
  );

  afterEach(() => {
    fixtures.catalogueState = "ready";
    fixtures.freshCards = undefined;
    fixtures.readCache.mockReset();
    fixtures.refetch.mockReset();
  });

  function useCachedCatalogue() {
    fixtures.catalogueState = "loading";
    fixtures.readCache.mockResolvedValue(cachedCards);
  }

  it("affiche les cartes possedees avant le catalogue actualise", async () => {
    useCachedCatalogue();
    render(<CollectionPage />);

    expect(await screen.findByText("Common en cache")).toBeTruthy();
    expect(screen.getByText("Mythic awakened")).toBeTruthy();
    expect(screen.getByText(
      "Affichage rapide depuis le cache · actualisation en cours."
    )).toBeTruthy();
    expect(screen.queryByText("Rare card")).toBeNull();
  });

  it("interdit les transactions et masque les anciennes estimations", async () => {
    useCachedCatalogue();
    render(<CollectionPage />);

    await screen.findByText("Common en cache");

    const sale = screen.getByRole("button", {
      name: "Vendre Common en cache",
    });

    const recycle = screen.getByRole("button", {
      name: /Recyclage en attente/,
    });

    expect(sale).toBeDisabled();
    expect(recycle).toBeDisabled();

    expect(screen.queryAllByText(/Estimation locale :/))
      .toHaveLength(0);

    expect(screen.queryAllByText(/Recyclage local :/))
      .toHaveLength(0);

    const before = localStorage.getItem("zenkai_guest_collection");

    fireEvent.click(sale);
    fireEvent.click(recycle);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem("zenkai_guest_collection"))
      .toBe(before);
  });

  it("remplace le cache et reactive les transactions", async () => {
    useCachedCatalogue();
    const view = render(<CollectionPage />);

    await screen.findByText("Common en cache");

    fixtures.catalogueState = "ready";
    view.rerender(<CollectionPage />);

    expect(await screen.findByText("Common")).toBeTruthy();
    expect(screen.queryByText("Common en cache")).toBeNull();

    expect(screen.getByRole("button", {
      name: "Vendre Common",
    })).toBeEnabled();

    expect(screen.getByRole("button", {
      name: "Recycler · +6 Zen locaux",
    })).toBeEnabled();

    expect(screen.getByText("Estimation locale : 15 Zen"))
      .toBeTruthy();
  });

  it("utilise la rarete actualisee plutot que celle du cache", async () => {
    useCachedCatalogue();
    const view = render(<CollectionPage />);

    await screen.findByText("Common en cache");

    fixtures.freshCards = cards.map(card =>
      card.id === "common"
        ? { ...card, rarity: "epique" }
        : card
    );

    fixtures.catalogueState = "ready";
    view.rerender(<CollectionPage />);

    const filters = within(screen.getByRole("group", {
      name: "Filtrer par rareté",
    }));

    expect(filters.getByRole("button", {
      name: /pique 1/i,
    })).toBeTruthy();

    expect(filters.getByRole("button", {
      name: "Rare 0",
    })).toBeTruthy();
  });

  it("conserve la consultation en cas de panne reseau", async () => {
    useCachedCatalogue();
    fixtures.catalogueState = "error";

    render(<CollectionPage />);

    expect(await screen.findByText("Common en cache")).toBeTruthy();
    expect(screen.getByText(
      "Catalogue en cache · consultation uniquement."
    )).toBeTruthy();

    expect(screen.getByRole("button", {
      name: "Vendre Common en cache",
    })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", {
      name: "Réessayer",
    }));

    expect(fixtures.refetch).toHaveBeenCalledTimes(1);
  });

  it("ne remplace jamais le catalogue courant par un cache arrive en retard", async () => {
    fixtures.catalogueState = "loading";

    let resolveCache!: (value: Card[]) => void;

    fixtures.readCache.mockReturnValue(
      new Promise<Card[]>(resolve => {
        resolveCache = resolve;
      })
    );

    const view = render(<CollectionPage />);

    await waitFor(() =>
      expect(fixtures.readCache).toHaveBeenCalled()
    );

    fixtures.catalogueState = "ready";
    view.rerender(<CollectionPage />);

    await act(async () => {
      resolveCache(cachedCards);
    });

    expect(screen.getByText("Common")).toBeTruthy();
    expect(screen.queryByText("Common en cache")).toBeNull();

    expect(screen.getByRole("button", {
      name: "Vendre Common",
    })).toBeEnabled();
  });
});
