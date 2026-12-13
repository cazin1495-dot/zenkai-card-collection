import { settleGuestMarketWithQuotes } from "@/lib/market-settlement";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";
import {
  addGuestCollectionCards,
  getGuestBalance,
  getGuestCollection,
  updateGuestState,
} from "@/lib/guest-collection";
import { LocalMarket, indexMarketQuotes, isVisibleMarketSale, indexMarketOwnership } from "./LocalMarket";
import { getGuestMarket, initializeGuestMarket, listGuestCopy } from "@/lib/guest-market";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";
import { seedLegacyAuction } from "@/test/legacy-market";

const cards: Card[] = [
  { id: "c", name: "Alpha", title: "", description: "", rarity: "commune", sort_order: 0 },
  { id: "r", name: "Beta", title: "", description: "", rarity: "rare", sort_order: 1 },
];
let catalogFails = false;
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards-market-test"], queryFn: async () => {
    if (catalogFails) throw new Error("offline");
    return cards;
  } },
}));

describe("guest market interface", () => {
  beforeEach(() => {
    localStorage.clear();
    catalogFails = false;
    vi.restoreAllMocks();
  });

    it("buys from a fictitious merchant and lists and cancels a specific copy", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <LocalMarket />
      </QueryClientProvider>,
    );

    const offer = (await screen.findByText("Alpha")).closest("article")!;
    fireEvent.click(within(offer).getByRole("button", { name: "Acheter" }));

    await waitFor(() => expect(getGuestBalance()).toBe(490));

    const copy = getGuestCollection()[0]!;

    act(() => {
      addGuestCollectionCards([
        { userCardId: "another", card: cards[0]! },
      ]);
    });

    fireEvent.click(screen.getByRole("button", {
      name: "Mettre une carte en vente",
    }));

    const dialog = screen.getByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", {
      name: /Choisir un personnage/,
    }));

    const choice = await within(dialog).findByRole('button', { name: /Alpha.*commune.*2 copies/ });
    expect(choice).toHaveTextContent('×2');
    fireEvent.click(choice);

    fireEvent.change(within(dialog).getByLabelText(/Prix de vente/), {
      target: { value: "80" },
    });

    fireEvent.click(within(dialog).getByRole("button", {
      name: "Mettre en vente",
    }));

    await waitFor(() =>
      expect(getGuestCollection()).toHaveLength(1),
    );

    expect([copy.id, 'another']).toContain(getGuestCollection()[0]!.id);

    const ownOffer = screen.getByText("Toi").closest("article")!;
    expect(within(ownOffer).getByText("80 Zen")).toBeTruthy();

    fireEvent.click(within(ownOffer).getByRole("button", {
      name: "Annuler l'annonce",
    }));

    expect(getGuestCollection().map(row => row.id).sort()).toEqual([copy.id, 'another'].sort());
    expect(getGuestBalance()).toBe(490);
  });


  it("filters market listings by rarity and resets the filters", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <LocalMarket />
      </QueryClientProvider>
    );

    await screen.findByText("Alpha");

    const filters = screen.getByRole("group", {
      name: "Filtrer le marché par rareté",
    });

    expect(within(filters).getAllByRole("button"))
      .toHaveLength(9);

    expect(within(filters).getByRole("button", {
      name: "Toutes",
    })).toHaveAttribute("aria-pressed", "true");

    const total = screen.getAllByRole("article").length;
    const balance = getGuestBalance();
    const collection = getGuestCollection();

    fireEvent.click(within(filters).getByRole("button", {
      name: "Commune",
    }));

    const visible = screen.getAllByRole("article");

    expect(visible.length).toBeGreaterThan(0);

    for (const article of visible) {
      expect(within(article).getByText("Commune", {
        exact: true,
      })).toBeTruthy();
    }

    expect(screen.queryByText("Beta")).toBeNull();

    expect(screen.getByText(
      `${visible.length} / ${total} annonces`
    )).toBeTruthy();

    fireEvent.click(screen.getByRole("button", {
      name: "Réinitialiser les filtres",
    }));

    expect(screen.getAllByRole("article")).toHaveLength(total);

    expect(within(filters).getByRole("button", {
      name: "Toutes",
    })).toHaveAttribute("aria-pressed", "true");

    expect(getGuestBalance()).toBe(balance);
    expect(getGuestCollection()).toEqual(collection);
  });

  it("combines anime search and rarity without case or accent sensitivity", async () => {
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: Infinity },
      },
    });

    client.setQueryData(["cards-market-test"], [
      { ...cards[0]!, title: "Épopée du Nord" },
      cards[1]!,
    ]);

    render(
      <QueryClientProvider client={client}>
        <LocalMarket />
      </QueryClientProvider>
    );

    await screen.findByText("Alpha");

    const search = screen.getByLabelText(
      "Rechercher une carte sur le marché"
    );

    const filters = screen.getByRole("group", {
      name: "Filtrer le marché par rareté",
    });

    fireEvent.change(search, {
      target: { value: "  EPOPEE  " },
    });

    expect(screen.getByText("Alpha")).toBeTruthy();
    expect(screen.queryByText("Beta")).toBeNull();

    fireEvent.click(within(filters).getByRole("button", {
      name: "Rare",
    }));

    expect(screen.queryByText("Alpha")).toBeNull();

    expect(screen.getByText(
      "Aucune annonce ne correspond à ces filtres."
    )).toBeTruthy();

    expect(screen.queryAllByRole("article")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", {
      name: "Réinitialiser les filtres",
    }));

    expect(search).toHaveValue("");
    expect(screen.getByText("Alpha")).toBeTruthy();
  });

  it("preserves rarity filters across market tabs", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);

    initializeGuestMarket(cards);
    seedLegacyAuction("r", Date.now());

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <LocalMarket />
      </QueryClientProvider>
    );

    await screen.findByText("Alpha");

    const filters = screen.getByRole("group", {
      name: "Filtrer le marché par rareté",
    });

    const rareButton = within(filters).getByRole("button", {
      name: "Rare",
    });

    fireEvent.click(rareButton);

    fireEvent.click(screen.getByRole("button", {
      name: "Enchères",
    }));

    expect(rareButton).toHaveAttribute("aria-pressed", "true");

    expect(screen.getAllByText("Beta").length)
      .toBeGreaterThan(0);

    for (const article of screen.getAllByRole("article")) {
      expect(within(article).getAllByText("Rare", {
        exact: true,
      }).length).toBeGreaterThan(0);
    }

    for (const tab of [/^Mes ventes/, /^Mes enchères/]) {
      fireEvent.click(screen.getByRole("button", {
        name: tab,
      }));

      expect(rareButton).toHaveAttribute("aria-pressed", "true");

      expect(screen.getByText(
        "Aucune annonce dans cet onglet."
      )).toBeTruthy();
    }

    fireEvent.click(screen.getByRole("button", {
      name: "Achat immédiat",
    }));

    expect(rareButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Alpha")).toBeNull();
  });

  it("places a bid using the displayed minimum and reserves the Zen", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    initializeGuestMarket(cards);
    seedLegacyAuction("r", Date.now());
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LocalMarket />
      </QueryClientProvider>,
    );
    await screen.findByText("Alpha");
    fireEvent.click(screen.getByRole("button", { name: "Enchères" }));
    const auction = screen.getAllByText("Beta")[0]!.closest("article")!;
    expect(within(auction).getByText("Départ : 60 Zen")).toBeTruthy();
    fireEvent.click(within(auction).getByRole("button", { name: "Enchérir (+50 Zen / +10 %)" }));
    await waitFor(() => expect(getGuestBalance()).toBe(440));
    expect(within(auction).getByText("Enchère actuelle : 60 Zen")).toBeTruthy();
    expect(within(auction).getByText("Toi")).toBeTruthy();
  });

  it("uses the custom amount independently of the quick bid", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    initializeGuestMarket(cards);
    seedLegacyAuction("r", Date.now());
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    await screen.findByText("Alpha");
    fireEvent.click(screen.getByRole("button", { name: "Enchères" }));
    const auction = screen.getAllByText("Beta")[0]!.closest("article")!;
    fireEvent.change(within(auction).getByLabelText("Enchère personnalisée pour Beta"), {
      target: { value: "100" },
    });

    fireEvent.click(within(auction).getByRole("button", { name: "Enchérir ce montant" }));
    expect(getGuestBalance()).toBe(400);
    fireEvent.click(within(auction).getByRole("button", { name: "Enchérir (+50 Zen / +10 %)" }));
    expect(getGuestBalance()).toBe(350);
    expect(within(auction).getByText("Enchère actuelle : 150 Zen")).toBeTruthy();
  });

  it("shows a popularity badge and reference value alongside the offer price", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(["cards-market-test"], [{ ...cards[0]!, popularity: 32000 }, cards[1]!]);
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    const offer = (await screen.findByText("Alpha")).closest("article")!;
    expect(within(offer).getByText("Populaire 🔥")).toBeTruthy();
    expect(within(offer).getByText("Valeur estimée : 15 Zen")).toBeTruthy();
    expect(within(offer).getByText("15 Zen")).toBeTruthy();
  });

  it("uses the current catalogue rarity rather than a stored listing rarity", async () => {
    initializeGuestMarket(cards);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(["cards-market-test"], [{ ...cards[0]!, rarity: "legendaire" }, cards[1]!]);
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    const offer = (await screen.findByText("Alpha")).closest("article")!;
    expect(offer).toHaveTextContent("Légendaire");
    expect(within(offer).getByText("10 Zen")).toBeTruthy();

    const filters = screen.getByRole("group", {
      name: "Filtrer le marché par rareté",
    });

    fireEvent.click(within(filters).getByRole("button", {
      name: "Commune",
    }));

    expect(screen.queryByText("Alpha")).toBeNull();

    fireEvent.click(within(filters).getByRole("button", {
      name: "Légendaire",
    }));

    expect(screen.getByText("Alpha")).toBeTruthy();

  });

    it("requires a reference and allows valid Transcendance sales", () => {
    const gon = CUSTOM_TRANSCENDANCE_CARDS.find((entry) => entry.id === "trans-gon");
    if (!gon) throw new Error("Gon Transcendance absent.");

    const exclusive = customTranscendanceAsCard(gon);
    const base = {
      ...cards[0]!,
      id: "al-30",
      name: "Gon Freecss",
      image_url: "/gon-base.jpg",
    };

    initializeGuestMarket(cards);

    addGuestCollectionCards([
      { userCardId: "exclusive", card: exclusive, customTranscendance: true },
      { userCardId: "evolved", card: base, transcended: true },
    ]);

    const balanceBefore = getGuestBalance();
    const collectionBefore = getGuestCollection();
    const listingsBefore = getGuestMarket().listings;

    expect(() =>
      listGuestCopy("exclusive", exclusive, "fixed", 100, 2),
    ).toThrow(/Prix de reference premium indisponible/);

    expect(getGuestCollection()).toEqual(collectionBefore);
    expect(getGuestBalance()).toBe(balanceBefore);
    expect(getGuestMarket().listings).toEqual(listingsBefore);

    const catalog = [...cards, base, exclusive];
    const now = Date.now();

    const exclusiveListing = listGuestCopy(
      "exclusive", exclusive, "fixed",
      20000, 60, now, null, catalog
    );

    const evolvedListing = listGuestCopy(
      "evolved", base, "fixed",
      15000, 60, now, null, catalog
    );

    expect(exclusiveListing.rarity).toBe("transcendance");
    expect(evolvedListing.rarity).toBe("transcendance");

    expect(exclusiveListing.copy)
      .toMatchObject({ customTranscendance: true });

    expect(evolvedListing.copy)
      .toMatchObject({ transcended: true });

    expect(exclusiveListing.premiumReferencePrice)
      .toBeGreaterThan(0);

    expect(evolvedListing.premiumReferencePrice)
      .toBeGreaterThan(0);

    expect(getGuestCollection()).toEqual([]);
    expect(getGuestBalance()).toBe(balanceBefore);

    expect(getGuestMarket().listings)
      .toHaveLength(listingsBefore.length + 2);
  });

  it("opens the auction tab when arriving from an auction publication", async () => {
    window.history.replaceState(null, "", "/boutique#encheres");
    try {
      initializeGuestMarket(cards);
      seedLegacyAuction("r", Date.now());
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={client}>
          <LocalMarket />
        </QueryClientProvider>,
      );
      expect((await screen.findAllByText("Beta")).length).toBeGreaterThan(0);
      expect(screen.getByRole("button", { name: "Enchères" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

   it("crée une enchère de six heures et paie la vente à l'échéance", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);

    addGuestCollectionCards([
      { userCardId: "copy", card: cards[0]! },
    ]);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });


    client.setQueryData(["zenkai-market-quotes"], [
      {
        card_id: "c",
        form: "base",
        current_price: 100,
        previous_price: 100,
        unique_owners: 0,
        circulating_copies: 0,
        calculated_at: new Date().toISOString(),
        reference: {
          name: "Alpha",
          rarity: "commune",
          reference_price: 10,
        },
      },
    ]);

    render(
      <QueryClientProvider client={client}>
        <LocalMarket />
      </QueryClientProvider>,
    );

    await screen.findByText("Alpha");

    fireEvent.click(screen.getByRole("button", { name: "Enchères" }));
    fireEvent.click(screen.getByRole("button", { name: "Créer une enchère" }));

    const dialog = screen.getByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", {
      name: /Choisir un personnage/,
    }));

    const choice = await within(dialog).findByRole("button", {
      name: /Alpha.*commune/,
    });

    fireEvent.click(choice);

    fireEvent.change(within(dialog).getByLabelText(/Mise de départ/), {
      target: { value: "90" },
    });

    fireEvent.change(within(dialog).getByLabelText(/Achat immédiat/), {
      target: { value: "" },
    });

    fireEvent.click(within(dialog).getByRole("button", {
      name: "6 h",
    }));

    fireEvent.click(within(dialog).getByRole("button", {
      name: "Mettre en vente",
    }));

    const listing = getGuestMarket().listings.find(
      (item) => item.seller === "guest",
    )!;

    expect(listing).toBeDefined();
    expect(listing.kind).toBe("auction");
    expect(listing.buyoutPrice).toBeNull();
    expect(listing.npcPriceCeiling).toBe(100);
    expect(listing.endAt! - listing.npcAt!).toBe(
      6 * 3_600_000 - 30_000,
    );

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(getGuestCollection()).toEqual([]);
    expect(getGuestBalance()).toBe(500);

    act(() => {
      client.setQueryData(["zenkai-market-quotes"], [
        {
          card_id: "c",
          form: "base",
          current_price: 100,
          previous_price: 100,
          unique_owners: 0,
          circulating_copies: 0,
          calculated_at: new Date(listing.endAt!).toISOString(),
          reference: {
            name: "Alpha",
            rarity: "commune",
            reference_price: 10,
          },
        },
      ], { updatedAt: listing.endAt! });

      settleGuestMarketWithQuotes(client, listing.endAt!);
    });

    expect(getGuestBalance()).toBe(590);
    expect(getGuestMarket().listings.some(
      (item) => item.id === listing.id,
    )).toBe(false);
  });

  it("affiche et réalise l'achat immédiat d'une enchère fictive", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    initializeGuestMarket(cards);
    seedLegacyAuction("r", Date.now());
    const listing = getGuestMarket().listings.find((item) => item.kind === "auction")!;
    const listings = getGuestMarket().listings.map((item) => item.id === listing.id ? { ...item, buyoutPrice: 200 } : item);
    updateGuestState((state) => ({ state: { ...state, market: { listings } }, result: undefined }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const { cardsQuery } = await import("@/lib/queries");
    client.setQueryData(cardsQuery.queryKey, [...cards, { ...cards[0]!, id: "epic-test", name: "Gamma", rarity: "epique" }]);
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    await screen.findByText("Alpha");
    fireEvent.click(screen.getByRole("button", { name: "Enchères" }));
    const auction = screen.getAllByText("Beta")[0]!.closest("article")!;
    expect(within(auction).getByRole("button", { name: "Enchérir (+50 Zen / +10 %)" })).toBeEnabled();
    fireEvent.click(within(auction).getByRole("button", { name: "Achat immédiat · 200 Zen" }));
    expect(getGuestBalance()).toBe(300);
    expect(getGuestCollection().map((row) => row.card_id)).toEqual(["r"]);
    await waitFor(() => expect(getGuestMarket().listings.filter((item) => item.kind === "auction" && item.seller === "npc")).toHaveLength(6));
    expect(getGuestMarket().listings.some((item) => item.id === listing.id)).toBe(false);
  });

  it("affiche les durées longues sans couleur d'urgence, puis met en évidence la dernière heure", async () => {
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);
    initializeGuestMarket(cards, now);
    seedLegacyAuction("r", now);
    const listing = getGuestMarket().listings.find((item) => item.kind === "auction")!;
    const updateEnd = (endAt: number) => {
      const listings = getGuestMarket().listings.map((item) => item.id === listing.id ? { ...item, endAt } : item);
      updateGuestState((state) => ({ state: { ...state, market: { listings } }, result: undefined }));
    };
    updateEnd(now + 38 * 3_600_000);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    await screen.findByText("Alpha");
    fireEvent.click(screen.getByRole("button", { name: "Enchères" }));
    const auction = screen.getAllByText("Beta")[0]!.closest("article")!;
    expect(within(auction).getByText("1j 14h")).not.toHaveClass("text-amber-400");
    act(() => updateEnd(now + 5 * 3_600_000 + 42 * 60_000));
    expect(within(auction).getByText("5h 42m")).not.toHaveClass("text-amber-400");
    act(() => updateEnd(now + 59 * 60_000 + 59_000));
    expect(within(auction).getByText("59:59")).toHaveClass("text-amber-400");
  });

  it("initialise les enchères avec les cartes intégrées si le catalogue distant échoue", async () => {
    catalogFails = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    expect(await screen.findByText(/Catalogue distant indisponible/)).toBeTruthy();
    await waitFor(() => expect(getGuestMarket().listings.filter((item) => item.kind === "auction" && item.seller === "npc")).toHaveLength(6));
  });
});

describe("dynamic market quotes", () => {
  const quote = (card_id: string, form: string, current_price: number) => ({
    card_id, form, current_price, previous_price: current_price,
    unique_owners: 1, circulating_copies: 1, calculated_at: new Date().toISOString(),
    reference: { name: card_id, rarity: "rare", reference_price: 5000 },
  });
  it("uses the current price for each card form", () => {
    const index = indexMarketQuotes([quote("meliodas", "base", 1619), quote("meliodas", "awakened", 8000), quote("trans-meliodas", "exclusive", 9478)]);
    expect(index.get("meliodas:base")).toBe(1619);
    expect(index.get("meliodas:awakened")).toBe(8000);
    expect(index.get("trans-meliodas:exclusive")).toBe(9478);
    expect(index.get("trans-meliodas:base")).toBeUndefined();
  });
  it("does not invent a missing quote", () => {
    expect(indexMarketQuotes([]).get("missing:base")).toBeUndefined();
  });
});


describe("Mes ventes - Beta 2", () => {
  it("visibility: active", () => {
    expect(isVisibleMarketSale(true, "active")).toBe(true);
  });
  it("visibility: sold", () => {
    expect(isVisibleMarketSale(true, "sold")).toBe(false);
  });
  it("visibility: cancelled", () => {
    expect(isVisibleMarketSale(true, "cancelled")).toBe(false);
  });
  it("visibility: expired", () => {
    expect(isVisibleMarketSale(true, "expired")).toBe(false);
  });
  it("hides missing server status", () => {
    expect(isVisibleMarketSale(true, undefined)).toBe(false);
  });
  it("preserves local market behavior", () => {
    expect(isVisibleMarketSale(false, undefined)).toBe(true);
  });
});


describe("Market ownership", () => {
  it("counts each form independently", () => {
    const exclusive = CUSTOM_TRANSCENDANCE_CARDS.find(card => card.id === "trans-gon");
    if (!exclusive) throw new Error("Missing exclusive card");
    const premium = customTranscendanceAsCard(exclusive);
    const catalog = new Map([...cards, premium].map(card => [card.id, card]));
    const counts = indexMarketOwnership([{card_id: "c"}, {card_id: "c"}, {card_id: "c", transcended: true}, {card_id: premium.id}], catalog);
    expect(counts.get("c:base")).toBe(2);
    expect(counts.get("c:awakened")).toBe(1);
    expect(counts.get(premium.id + ":exclusive")).toBe(1);
    expect(counts.get("r:base")).toBeUndefined();
  });

  it("handles empty collections and unknown cards", () => {
    const catalog = new Map(cards.map(card => [card.id, card]));
    expect(indexMarketOwnership([], catalog).size).toBe(0);
    expect(indexMarketOwnership([{card_id: "unknown"}], catalog).size).toBe(0);
  });

  it("filters ownership and updates when collection changes", async () => {
    localStorage.clear();
    catalogFails = false;
    initializeGuestMarket(cards);
    addGuestCollectionCards([{userCardId: "owned-alpha", card: cards[0]!}]);
    const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
    render(<QueryClientProvider client={client}><LocalMarket /></QueryClientProvider>);
    const alpha = (await screen.findByText("Alpha")).closest("article")!;
    await waitFor(() => expect(alpha).toHaveTextContent("Possédée · 1 exemplaire"));
    const beta = screen.getByText("Beta").closest("article")!;
    expect(beta).toHaveTextContent("Non possédée");
    const filters = screen.getByRole("group", {name: "Filtrer le marche par possession"});
    fireEvent.click(within(filters).getByRole("button", {name: "Non possédées"}));
    expect(screen.queryByText("Alpha")).toBeNull();
    expect(screen.getByText("Beta")).toBeTruthy();
    fireEvent.click(within(filters).getByRole("button", {name: /^Possédées$/}));
    expect(screen.queryByText("Beta")).toBeNull();
    act(() => { addGuestCollectionCards([{userCardId: "owned-alpha-2", card: cards[0]!}]); });
    await waitFor(() => expect(screen.getByText("Possédée · 2 exemplaires")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", {name: "Réinitialiser les filtres"}));
    expect(screen.getByText("Beta")).toBeTruthy();
  });
});
