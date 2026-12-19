import { readNotifications } from "@/lib/notifications";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";
import { addGuestCollectionCards, getGuestCollection } from "@/lib/guest-collection";
import { getGuestMarket } from "@/lib/guest-market";
import { CollectionPage } from "./-collection-page";

const cards: Card[] = [
  { id: "c", name: "Alpha", title: "", description: "", rarity: "commune", sort_order: 0 },
];
const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  session: null as { user: { id: string } } | null,
  guest: true,
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: mocks.session, guest: mocks.guest }) }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/hooks/use-zenkai-plus", () => ({
  useZenkaiPlus: () => ({ state: { active: false }, error: false }),
}));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards-sale-test"], queryFn: async () => cards },
  collectionQuery: () => ({
    queryKey: ["collection"],
    queryFn: async () => [{ id: "server-copy", card_id: "c", transcended: false, awaken_attempted: false }],
  }),
}));
vi.mock("@/lib/game", () => ({
  gameQuery: () => ({ queryKey: ["game"], queryFn: async () => null }),
}));
vi.mock("@/components/Transcendance", () => ({
  InspectableCard: ({ card }: { card: Card }) => <div>{card.name}</div>,
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

describe("selling from collection", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.clear();
  });
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    localStorage.clear();
    mocks.session = null;
    mocks.guest = true;
    expect(getGuestCollection()).toEqual([]);
  });

    it("preselects the newest duplicate, creates an auction and warns before selling the last copy", async () => {
    addGuestCollectionCards([
      { userCardId: "older", card: cards[0]! },
      { userCardId: "newer", card: cards[0]! },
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
        <CollectionPage />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole("button", {
      name: "Vendre Alpha",
    }));

    let dialog = screen.getByRole("dialog");

    expect(within(dialog).getByLabelText(/Prix de vente/)).toHaveValue(100);
    expect(within(dialog).queryByText(/Dernier exemplaire/i)).toBeNull();

    fireEvent.click(within(dialog).getByRole("button", {
      name: "Enchère",
    }));

    expect(within(dialog).getByLabelText(/Mise de départ/)).toHaveValue(80);
    expect(within(dialog).getByLabelText(/Achat immédiat/)).toHaveValue(120);

    fireEvent.change(within(dialog).getByLabelText(/Achat immédiat/), {
      target: { value: "333" },
    });

    fireEvent.click(within(dialog).getByRole("button", {
      name: "12 h",
    }));

    fireEvent.click(within(dialog).getByRole("button", {
      name: /^Mettre en vente/,
    }));

    await waitFor(() =>
      expect(getGuestCollection().map((row) => row.id)).toEqual(["older"])
    );

    const listing = getGuestMarket().listings.find(
      (item) => item.seller === "guest"
    )!;

    expect(listing.kind).toBe("auction");
    expect(listing.copy?.id).toBe("newer");
    expect(listing.buyoutPrice).toBe(333);
    expect(listing.npcPriceCeiling).toBe(100);
    expect(listing.price).toBe(80);
    expect(listing.endAt! - listing.npcAt!).toBe(12 * 3_600_000 - 30_000);
    expect(readNotifications("guest")).toEqual([]);
    expect(mocks.success).toHaveBeenCalledWith(
      `${listing.cardName} mise en vente sur le marché fictif.`,
      expect.objectContaining({ description: expect.anything() }),
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Vendre Alpha" })).toBeEnabled()
    );

    fireEvent.click(screen.getByRole("button", {
      name: "Vendre Alpha",
    }));

    dialog = screen.getByRole("dialog");

    expect(within(dialog).getByText(/Dernier exemplaire/i)).toBeTruthy();

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);

    fireEvent.click(within(dialog).getByRole("button", {
      name: /^Mettre en vente/,
    }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(getGuestCollection()).toHaveLength(1);

    confirm.mockRestore();
  });

    it("distinguishes evolved copies and blocks sales without a reference", async () => {
    addGuestCollectionCards([
      { userCardId: "base", card: cards[0]! },
      { userCardId: "awakened", card: cards[0]!, transcended: true },
    ]);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <CollectionPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("button", {
      name: "Vendre Alpha",
    })).toBeEnabled();

    expect(screen.getByRole("button", {
      name: "Vendre Alpha transcendée",
    })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", {
      name: "Détails Alpha transcendée",
    }));

    const dialog = screen.getByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", {
      name: "Vendre",
    }));

    const saleDialog = await screen.findByRole("dialog", {
      name: "Mettre en vente",
    });

    expect(within(saleDialog).getByLabelText(
      /Prix de vente/
    )).toHaveValue(null);

    expect(within(saleDialog).getByRole("button", {
      name: /^Mettre en vente$/,
    })).toBeDisabled();

    expect(getGuestCollection()).toHaveLength(2);
  });


  it("opens the sale form for the chosen card from its detail dialog", async () => {
    addGuestCollectionCards([{ userCardId: "copy", card: cards[0]! }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><CollectionPage /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Détails Alpha" }));
    let dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Estimation locale : 10 Zen")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Vendre" }));
    dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("Alpha")).toBeTruthy();
    expect(within(dialog).getByLabelText(/Prix de vente/)).toHaveValue(10);
    expect(within(dialog).getByRole("button", {
      name: /^Mettre en vente/,
    })).toBeEnabled();
    expect(within(dialog).getByText(/Dernier exemplaire/i)).toBeTruthy();
  });

   it("allows a signed-in player to sell a local copy", async () => {
    mocks.session = { user: { id: "alice" } };
    mocks.guest = false;

    addGuestCollectionCards([
      { userCardId: "local-copy", card: cards[0]! },
    ]);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <CollectionPage />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole("button", {
      name: "Vendre Alpha",
    }));

    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getByLabelText(/Prix de vente/)).toHaveValue(10);

    vi.spyOn(window, "confirm").mockReturnValue(true);

    fireEvent.click(within(dialog).getByRole("button", {
      name: /^Mettre en vente/,
    }));

    await waitFor(() =>
      expect(getGuestCollection()).toHaveLength(0)
    );

    const listing = getGuestMarket().listings.find(
      (item) => item.seller === "guest"
    );

    expect(listing?.copy?.id).toBe("local-copy");
  });

   it("shows market copies in the local collection without an account or guest mode", async () => {
    mocks.guest = false;

    addGuestCollectionCards([
      { userCardId: "local-copy", card: cards[0]! },
    ]);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <CollectionPage />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole("button", {
      name: "Vendre Alpha",
    }));

    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getByText("Alpha")).toBeTruthy();
    expect(within(dialog).getByLabelText(/Prix de vente/)).toHaveValue(10);

    vi.spyOn(window, "confirm").mockReturnValue(true);

    fireEvent.click(within(dialog).getByRole("button", {
      name: /^Mettre en vente/,
    }));

    await waitFor(() =>
      expect(getGuestCollection()).toHaveLength(0)
    );

    expect(getGuestMarket().listings.find(
      (item) => item.seller === "guest"
    )?.copy?.id).toBe("local-copy");
  });
});

it("sells two of three identical copies at the unit price", async () => {
  localStorage.clear();
  mocks.session = null;
  mocks.guest = true;
  addGuestCollectionCards([
    { userCardId: "copy-one", card: cards[0]! },
    { userCardId: "copy-two", card: cards[0]! },
    { userCardId: "copy-three", card: cards[0]! },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  try {
    render(<QueryClientProvider client={client}><CollectionPage /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Vendre Alpha" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Prix de vente/), { target: { value: "500" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Augmenter la quantit/ }));
    expect(within(dialog).getByText(/Total potentiel : 1\s*000 Zen/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Mettre en vente 2 exemplaires" }));
    await waitFor(() => expect(getGuestCollection()).toHaveLength(1));
    const listings = getGuestMarket().listings.filter(item => item.seller === "guest");
    expect(listings).toHaveLength(2);
    expect(new Set(listings.map(item => item.copy?.id)).size).toBe(2);
    expect(listings.every(item => item.price === 500)).toBe(true);
    expect(listings.map(item => item.copy?.id)).not.toContain(getGuestCollection()[0]!.id);
    expect(confirm).not.toHaveBeenCalled();
  } finally {
    cleanup();
    confirm.mockRestore();
    localStorage.clear();
  }
});
