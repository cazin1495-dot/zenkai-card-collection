import { setPlus } from "@/lib/subscription";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoostersPage, BoosterDropRates } from "./-index-page";
import { PACKS, PACK_ARTWORK_BY_PACK, type Card } from "@/lib/cards";
import { addGuestCollectionCards, getGuestCollection, getGuestState, updateGuestState } from "@/lib/guest-collection";
import { getQuestState, getSecretQuests } from "@/lib/quests";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";

const mocks = vi.hoisted(() => ({
  error: vi.fn(), rpc: vi.fn(),
  auth: { session: null as { user: { id: string } } | null, ready: true, guest: true },
  profile: null as { boosters_stored: number; stock_updated_at: string } | null,
  draw: vi.fn(),
  from: vi.fn(),
  collection: vi.fn(),
    pity: 0,
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => mocks.auth,
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, from: mocks.from } }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/lib/guest", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/guest")>(),
  createLocalGuestDraw: mocks.draw,
}));
vi.mock("@/lib/game", () => ({
  gameQuery: () => ({ queryKey: ["game"], queryFn: async () => null }),
}));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards"], queryFn: async () => cards },
  collectionQuery: () => ({ queryKey: ["collection"], queryFn: mocks.collection }),
  profileQuery: () => ({ queryKey: ["profile"], queryFn: async () => mocks.profile }),
   pityQuery: () => ({
    queryKey: ["pity"],
    queryFn: async () => mocks.pity,
  }),
}));

const cards: Card[] = [
  "commune", "non_commune", "rare", "epique", "mythique",
].map((rarity, index) => ({
  id: `card-${index}`, name: `Carte ${index}`, title: "", description: "",
  rarity: rarity as Card["rarity"], sort_order: index, category: "shonen",
}));

function showPage(preloadPity = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["cards"], cards);
        if (preloadPity) {
    client.setQueryData(["pity"], mocks.pity);
  }
  const result = render(<QueryClientProvider client={client}><BoostersPage /></QueryClientProvider>);
  return result;
}

describe("booster hub", () => {
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.auth.session = null;
    mocks.auth.guest = true;
    mocks.profile = null;
        mocks.pity = 0;
    mocks.collection.mockResolvedValue([]);
    mocks.draw.mockImplementation((catalog: Card[], _pack: string, count: number) =>
      Array.from({ length: count * 5 }, (_, i) => ({ userCardId: `draw-${i}`, card: catalog[i % catalog.length] })),
    );
  });
   it("preserves local pity instead of overwriting it with server data", () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.pity = 70;

    localStorage.setItem("zenkai_pity_v1:player", "40");

    showPage();

    expect(
      screen.getByText("210", { selector: "strong" })
    ).toBeTruthy();

    expect(
      localStorage.getItem("zenkai_pity_v1:player")
    ).toBe("40");
  });


    it("restores server pity when no local save exists", () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.pity = 70;

    showPage();

    expect(
      screen.getByText("180", { selector: "strong" })
    ).toBeTruthy();

      expect(
      getGuestState().pityByAccount?.["player"]
    ).toBe(70);
  });


   it("preserves pity after remounting the page", () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.pity = 70;

    localStorage.setItem("zenkai_pity_v1:player", "40");

    const first = showPage();

    expect(
      screen.getByText("210", { selector: "strong" })
    ).toBeTruthy();

    first.unmount();

    mocks.pity = 10;

    showPage();

    expect(
      screen.getByText("210", { selector: "strong" })
    ).toBeTruthy();

    expect(
      localStorage.getItem("zenkai_pity_v1:player")
    ).toBe("40");
  });


    it("preserves zero pity after a Mythic reset", () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.pity = 70;

    localStorage.setItem("zenkai_pity_v1:player", "0");

    showPage();

    expect(
      screen.getByText("250", { selector: "strong" })
    ).toBeTruthy();

    expect(
      localStorage.getItem("zenkai_pity_v1:player")
    ).toBe("0");
  });


    it("keeps pity separate when switching accounts", () => {
    mocks.auth.session = { user: { id: "player1" } };
    mocks.auth.guest = false;

    localStorage.setItem("zenkai_pity_v1:player1", "40");
    localStorage.setItem("zenkai_pity_v1:player2", "100");

    const page = showPage();

    expect(
      screen.getByText("210", { selector: "strong" })
    ).toBeTruthy();

    mocks.auth.session = { user: { id: "player2" } };
        page.unmount();
    showPage();

    expect(
      screen.getByText("150", { selector: "strong" })
    ).toBeTruthy();

    expect(
      localStorage.getItem("zenkai_pity_v1:player1")
    ).toBe("40");

    expect(
      localStorage.getItem("zenkai_pity_v1:player2")
    ).toBe("100");
  });


    it("blocks booster opening while pity is loading", () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.pity = 249;

    showPage(false);

    fireEvent.click(
      screen.getByRole("button", { name: /^ouvrir x1$/i })
    );

    expect(mocks.draw).not.toHaveBeenCalled();

    expect(mocks.error).toHaveBeenCalledWith(
      "Chargement du compteur Mythique en cours."
    );
  });


    it("persists pity after opening a booster without Mythic", async () => {
    localStorage.setItem("zenkai_pity_v1:guest", "40");

    mocks.draw.mockImplementation(() =>
      Array.from({ length: 5 }, (_, i) => ({
        userCardId: `pity-draw-${i}`,
        card: cards[0],
      }))
    );

    const page = showPage();

    fireEvent.click(
      screen.getByRole("button", { name: /^ouvrir x1$/i })
    );

    await waitFor(() => {
            expect(
        getGuestState().pityByAccount?.["guest"]
      ).toBe(41);
    });

    page.unmount();
    showPage();

    expect(
      screen.getByText("209", { selector: "strong" })
    ).toBeTruthy();
  });


    it("migrates legacy booster stock without resetting it", () => {
    localStorage.setItem(
      "zenkai_beta_boosters_v1",
      JSON.stringify({
        count: 7,
        updatedAt: Date.now(),
      })
    );

    showPage();

        expect(
      screen.getAllByText("7/20", { selector: "strong" })
    ).toHaveLength(2);

    expect(getGuestState().boosterStock?.count).toBe(7);

    fireEvent.click(
      screen.getByRole("button", { name: /^ouvrir x1$/i })
    );

    expect(getGuestState().boosterStock?.count).toBe(6);
    expect(getGuestCollection()).toHaveLength(5);
  });


    it("does not restore free boosters from corrupted stock", () => {
    localStorage.setItem(
      "zenkai_beta_boosters_v1",
      JSON.stringify({
        count: -5,
        updatedAt: Date.now(),
      })
    );

    showPage();

    expect(
      screen.getAllByText("0/20", { selector: "strong" })
    ).toHaveLength(2);

    fireEvent.click(
      screen.getByRole("button", { name: /^ouvrir x1$/i })
    );

    expect(mocks.draw).not.toHaveBeenCalled();
  });


   it("preserves free stock when booster storage fails", () => {
        localStorage.setItem("zenkai_pity_v1:guest", "40");

    showPage();

    const originalSetItem = Storage.prototype.setItem;

    const storageSpy = vi.spyOn(Storage.prototype, "setItem")
      .mockImplementation(function (this: Storage, key, value) {
        if (key === "zenkai_guest_collection") {
          throw new Error("Panne de sauvegarde simulée.");
        }

        originalSetItem.call(this, key, value);
      });

    try {
      fireEvent.click(
        screen.getByRole("button", { name: /^ouvrir x1$/i })
      );

      expect(mocks.draw).toHaveBeenCalledTimes(1);
      expect(getGuestState().boosterStock?.count).toBe(15);
      expect(getGuestCollection()).toHaveLength(0);
      expect(getGuestState().zen).toBe(500);
      expect(getGuestState().xp).toBe(0);
      expect(
        localStorage.getItem("zenkai_pity_v1:guest")
      ).toBe("40");

      expect(
        getGuestState().pityByAccount?.["guest"]
      ).toBeUndefined();

      expect(
        screen.getByText("210", { selector: "strong" })
      ).toBeTruthy();
      expect(mocks.error).toHaveBeenCalledWith(
        expect.stringMatching(/Sauvegarde de la collection impossible/)
      );
    } finally {
      storageSpy.mockRestore();
    }
  });


    it("regenerates one free booster after ten minutes", () => {
    localStorage.setItem(
      "zenkai_beta_boosters_v1",
      JSON.stringify({
        count: 7,
        updatedAt: Date.now() - 600000,
      })
    );

    showPage();

    expect(
      screen.getAllByText("8/20", { selector: "strong" })
    ).toHaveLength(2);

    fireEvent.click(
      screen.getByRole("button", { name: /^ouvrir x1$/i })
    );

    expect(getGuestState().boosterStock?.count).toBe(7);
    expect(getGuestCollection()).toHaveLength(5);
  });


    it("uses the latest saved pity instead of stale display", () => {
    localStorage.setItem("zenkai_pity_v1:guest", "40");

    showPage();

    expect(
      screen.getByText("210", { selector: "strong" })
    ).toBeTruthy();

    act(() => {
      updateGuestState((state) => ({
        state: {
          ...state,
          pityByAccount: {
            ...state.pityByAccount,
            guest: 249,
          },
        },
        result: undefined,
      }));

      // The draw must use persisted pity even before the UI refreshes.
      expect(screen.getByText("210", { selector: "strong" })).toBeTruthy();

      fireEvent.click(
        screen.getByRole("button", { name: /^ouvrir x1$/i })
      );
    });

    expect(mocks.draw).toHaveBeenCalledWith(
      expect.anything(),
      "shonen",
      1,
      undefined,
      249
    );

        expect(getGuestState().pityByAccount?.["guest"]).toBe(0);
  });


    it("rejects booster transaction when quest data is invalid", () => {
    updateGuestState((state) => ({
      state: {
        ...state,
        quests: "invalid",
        pityByAccount: {
          guest: 40,
        },
      },
      result: undefined,
    }));

    showPage();

    fireEvent.click(
      screen.getByRole("button", { name: /^ouvrir x1$/i })
    );

    expect(mocks.draw).toHaveBeenCalledTimes(1);
    expect(getGuestCollection()).toHaveLength(0);
    expect(getGuestState().boosterStock?.count).toBe(15);
    expect(getGuestState().zen).toBe(500);
    expect(getGuestState().xp).toBe(0);
        expect(getGuestState().pityByAccount?.["guest"]).toBe(40);

    expect(mocks.error).toHaveBeenCalledWith(
      expect.stringMatching(/Sauvegarde de la collection impossible/)
    );
  });


  it("switches the single inspector between free and Zenkai packs", () => {
    showPage();
    expect(screen.getByRole("heading", { name: "Choisis ton booster" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Gratuits" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("Gratuit")).toHaveLength(6);
    const inspector = screen.getByRole("complementary", { name: "Détails du booster" });
    expect(within(inspector).getByText("44,03 %")).toBeTruthy();
    expect(within(inspector).getByText("0,02 %")).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "Booster Zenkai" })).toBeNull();
    const artwork = screen.getByAltText("Booster Seinen");
    expect(artwork).toHaveClass("h-full", "w-full", "object-cover");
    expect(artwork.parentElement).toHaveClass("aspect-[2/3]");
    expect(artwork.closest('[role="radio"]')?.parentElement).toHaveClass("grid-cols-2", "sm:grid-cols-3");
    fireEvent.click(screen.getByRole("button", { name: "Boosters Zen" }));
    expect(screen.getAllByRole("radio", { name: "Booster Zenkai" })).toHaveLength(1);
    expect(screen.queryByRole("radio", { name: "Seinen" })).toBeNull();
    expect(within(inspector).getByText("0,7 %")).toBeTruthy();
    expect(within(inspector).getAllByText("0,1 %")).toHaveLength(2);
    fireEvent.click(within(inspector).getByRole("radio", { name: "5x" }));
    const purchase = within(inspector).getByRole("button", { name: /Acheter et ouvrir/ });
    expect(purchase.textContent).toMatch(/2[\s\u202f]500 Zen/);
    fireEvent.click(within(inspector).getByRole("radio", { name: "10x" }));
    expect(purchase.textContent).toMatch(/5[\s\u202f]000 Zen/);
    fireEvent.click(purchase);
    expect(mocks.error).toHaveBeenCalledWith(expect.stringMatching(/Il te faut 5[\s\u202f]000 Zen/));
    expect(mocks.rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Tous" }));
    expect(screen.getByRole("radio", { name: "Seinen" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Booster Zenkai" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gratuits" }));
    expect(screen.getByRole("radio", { name: "Shonen Mix" })).toHaveAttribute("aria-checked", "true");
  });

  it("shows the local balance and updates it when guest data changes", () => {
    showPage();
    fireEvent.click(screen.getByRole("button", { name: "Boosters Zen" }));
    expect(screen.getByText("500 Zen disponibles (local)")).toBeTruthy();
    expect(screen.getByText("prix par booster")).toBeTruthy();
    expect(screen.queryByText("boosters en stock")).toBeNull();
    act(() => updateGuestState((state) => ({ state: { ...state, zen: 1250 }, result: undefined })));
    expect(screen.getByText(/1[\s\u202f]250 Zen disponibles \(local\)/)).toBeTruthy();
    localStorage.setItem("zenkai_guest_collection", JSON.stringify({ rows: [], zen: 0 }));
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: "zenkai_guest_collection" })));
    expect(screen.getByText("0 Zen disponibles (local)")).toBeTruthy();
  });

  it("reports invalid local storage instead of displaying a fabricated balance", () => {
    localStorage.setItem("zenkai_guest_collection", "{");
    showPage();
    fireEvent.click(screen.getByRole("button", { name: "Boosters Zen" }));
    expect(screen.getByText("Solde local indisponible")).toHaveAttribute("role", "alert");
    expect(screen.getByText("Inventaire des récompenses indisponible.")).toHaveAttribute("role", "alert");
  });

function showAllPreviewCards() {
  let next = screen.queryByRole("button", { name: "Afficher plus (+24)" });
  while (next) {
    const count = screen.getByRole("dialog").querySelectorAll("article").length;
    fireEvent.click(next);
    expect(screen.getByRole("dialog").querySelectorAll("article").length).toBeGreaterThan(count);
    next = screen.queryByRole("button", { name: "Afficher plus (+24)" });
  }
}

  it("preserves Transcendance visibility when the guest collection changes", async () => {
    const card = CUSTOM_TRANSCENDANCE_CARDS[0]!;
    showPage();
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    showAllPreviewCards();
    expect(screen.getByText(card.name)).toBeTruthy();
    act(() => addGuestCollectionCards([{ userCardId: "owned-exclusive", card: customTranscendanceAsCard(card), customTranscendance: true }]));
    expect(await screen.findByText(card.name)).toBeTruthy();
    act(() => updateGuestState((state) => ({ state: { ...state, rows: [] }, result: undefined })));
    await waitFor(() => expect(screen.getByText(card.name)).toBeTruthy());
  }, 20000);

  it("keeps guest Transcendances visible when local collection data is invalid", async () => {
    localStorage.setItem("zenkai_guest_collection", "{");
    showPage();
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    expect(await screen.findByText(/Impossible de vérifier ta collection/)).toBeTruthy();
    showAllPreviewCards();
    expect(screen.getByText(CUSTOM_TRANSCENDANCE_CARDS[0]!.name)).toBeTruthy();
    expect(screen.queryByText("??? · Carte Transcendance")).toBeNull();
  }, 20000);

  it("uses the local collection for connected users too", async () => {
    const card = CUSTOM_TRANSCENDANCE_CARDS[0]!;
    addGuestCollectionCards([{ userCardId: "guest-exclusive", card: customTranscendanceAsCard(card), customTranscendance: true }]);
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    showPage();
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    showAllPreviewCards();
    expect(screen.getByText(card.name)).toBeTruthy();
    expect(mocks.collection).not.toHaveBeenCalled();
  }, 20000);

  it.each([false, true])("updates subscription capacity (connected: %s)", (connected) => {
    const userId = connected ? "player" : null;
    mocks.auth.session = userId ? { user: { id: userId } } : null;
    mocks.auth.guest = !connected;
    showPage();

    const inspector = screen.getByRole("complementary", { name: "Détails du booster" });

    expect(within(inspector).getByText("15/20")).toBeTruthy();

    for (const [tier, capacity] of [
      ["plus", 20],
      ["premium", 25],
      ["ultimate", 30],
      ["free", 20],
    ] as const) {
      act(() => { setPlus(userId, !connected, { tier }); });
      expect(within(inspector).getByText(`15/${capacity}`)).toBeTruthy();
      expect(getGuestState().boosterStock?.capacity).toBe(capacity);
    }

    expect(mocks.draw).not.toHaveBeenCalled();
  });

  it("restores the correct capacity when switching accounts", () => {
    setPlus("alice", false, { tier: "ultimate" });
    setPlus("bob", false, { tier: "premium" });
    mocks.auth.guest = false;
    mocks.auth.session = { user: { id: "alice" } };

    const first = showPage();
    expect(within(screen.getByRole("complementary", { name: "Détails du booster" })).getByText("15/30")).toBeTruthy();
    first.unmount();

    mocks.auth.session = { user: { id: "bob" } };
    showPage();
    expect(within(screen.getByRole("complementary", { name: "Détails du booster" })).getByText("15/25")).toBeTruthy();
    expect(getGuestState().boosterStock?.capacity).toBe(25);
  });

  it("shows local stock in the booster details even when the connected profile differs", async () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.profile = { boosters_stored: 4, stock_updated_at: new Date().toISOString() };
    showPage();
    const inspector = screen.getByRole("complementary", { name: "Détails du booster" });
    expect(within(inspector).getByText("15/20")).toBeTruthy();
    expect(within(inspector).queryByText(/^\+1 dans/)).toBeTruthy();
    expect(await screen.findByText(/Prochain gratuit dans/)).toBeTruthy();
    expect(within(inspector).getByRole("button", { name: "Ouvrir · Gratuit (15 restants)" })).toBeTruthy();
  });

  it.each([false, true])("updates shared local stock across packs (connected: %s)", async (connected) => {
    vi.useFakeTimers();
    if (connected) {
      mocks.auth.session = { user: { id: "player" } };
      mocks.auth.guest = false;
      mocks.profile = { boosters_stored: 4, stock_updated_at: new Date().toISOString() };
    }
    const { unmount } = showPage();
    try {
      const inspector = () => screen.getByRole("complementary", { name: "Détails du booster" });
      expect(within(inspector()).getByText("15/20")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Ouvrir x1" }));
      expect(screen.getByText("14/20", { selector: "strong" })).toBeTruthy();
     expect(screen.getByText(/\+1 dans 10:00/)).toBeTruthy();
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "← Boosters" })); });
      expect(within(inspector()).getByText("14/20")).toBeTruthy();
      expect(within(inspector()).getByText("+1 dans 09:57")).toBeTruthy();
      if (connected) {
        expect(within(inspector()).getByRole("button", { name: "Ouvrir · Gratuit (14 restants)" })).toBeTruthy();
        expect(within(inspector()).getByText(/Prochain gratuit dans 09:57/)).toBeTruthy();
      }

      mocks.draw.mockImplementationOnce((catalog: Card[], _pack: string, count: number) =>
        Array.from({ length: count * 5 }, (_, i) => ({ userCardId: `second-draw-${i}`, card: catalog[i % catalog.length] })),
      );
      fireEvent.click(screen.getByRole("radio", { name: "Shojo" }));
      const dialog = screen.getByRole("dialog", { name: "Ouvrir Shojo" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Ouvrir x5 · Gratuit" }));
      expect(mocks.draw).toHaveBeenLastCalledWith(expect.anything(), "shojo", 5, undefined, 0);
      expect(screen.getByText("9/20", { selector: "strong" })).toBeTruthy();
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "← Boosters" })); });
      expect(within(inspector()).getByText("9/20")).toBeTruthy();
      expect(within(inspector()).getByText("+1 dans 09:54")).toBeTruthy();
      if (connected) {
        expect(within(inspector()).getByRole("button", { name: "Ouvrir · Gratuit (9 restants)" })).toBeTruthy();
      }
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it("reveals a simulated guest booster and returns from the rarity-sorted summary", async () => {
    await act(async () => {
      showPage();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Ouvrir · Gratuit" }));
    });

    const fullSkip = await screen.findByRole("button", { name: "Full Skip" }, { timeout: 5000 });

    act(() => {
      expect(getQuestState(null).boosters).toBe(1);
    });

    await act(async () => {
      fireEvent.click(fullSkip);
    });

    expect(screen.getByRole("heading", { name: "Récapitulatif" })).toBeTruthy();

    for (let index = 4; index > 0; index--) {
      expect(screen.getByText(`Carte ${index}`).compareDocumentPosition(screen.getByText(`Carte ${index - 1}`)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "← Boosters" }));
    });

    expect(screen.getByRole("heading", { name: "Choisis ton booster" })).toBeTruthy();
  });

  it.each([1, 5, 10])("reopens the same pack and quantity x%s directly from summary", async (count) => {
    vi.useFakeTimers();
    let drawNumber = 0;
    mocks.draw.mockImplementation((catalog: Card[], _pack: string, n: number) => {
      const batch = ++drawNumber;
      return Array.from({ length: n * 5 }, (_, i) => ({ userCardId: `reopen-${batch}-${i}`, card: catalog[i % catalog.length] }));
    });
    const { unmount } = showPage();
    try {
      fireEvent.click(screen.getByAltText("Booster Shojo"));
      const dialog = screen.getByRole("dialog", { name: "Ouvrir Shojo" });
      fireEvent.click(within(dialog).getByRole("button", { name: `Ouvrir x${count} · Gratuit` }));
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
      const buttons = screen.getAllByRole("button", { name: `Ouvrir à nouveau x${count}` });
      expect(buttons).toHaveLength(2);
      const before = getGuestState();
      const button = buttons[0]!;
      fireEvent.click(button);
      fireEvent.click(button);
      if (count === 10) {
        expect(mocks.draw).toHaveBeenCalledTimes(1);
        expect(getGuestState()).toEqual(before);
      } else {
        expect(mocks.draw).toHaveBeenCalledTimes(2);
        expect(mocks.draw).toHaveBeenLastCalledWith(expect.anything(), "shojo", count, undefined, 0);
        expect(getGuestState().rows).toHaveLength(before.rows.length + count * 5);
        expect(getGuestState().boosterStock?.count).toBe((before.boosterStock?.count ?? 0) - count);
        await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
        fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
      }
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Retour aux boosters" })); });
      expect(screen.queryAllByRole("button", { name: /Ouvrir à nouveau/ })).toHaveLength(0);
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it("opens one booster from the mobile shortcut", () => {
    vi.useFakeTimers();
    const { unmount } = showPage();
    try {
      fireEvent.click(screen.getByRole("button", { name: "Ouvrir x1" }));
      expect(mocks.draw).toHaveBeenCalledWith(expect.anything(), "shonen", 1, undefined, 0);
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it.each([1, 5, 10])("chooses x%s by tapping the pack artwork", (count) => {
    vi.useFakeTimers();
    const { unmount } = showPage();
    try {
      fireEvent.click(screen.getByAltText("Booster Shojo"));
      const dialog = screen.getByRole("dialog", { name: "Ouvrir Shojo" });
      expect(dialog).toHaveClass("z-[999]");
      fireEvent.click(within(dialog).getByRole("button", { name: `Ouvrir x${count} · Gratuit` }));
      expect(mocks.draw).toHaveBeenCalledWith(expect.anything(), "shojo", count, undefined, 0);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("button", { name: "Déchirer le booster" }).closest("section")).toHaveClass("fixed", "inset-0", "z-[1000]");
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it("opens the selected mobile pack preview and purchases a Zenkai booster", async () => {
        vi.spyOn(Date.prototype, "getHours").mockReturnValue(12);
    vi.spyOn(Date.prototype, "getMinutes").mockReturnValue(30);
    showPage();
    fireEvent.click(screen.getByRole("radio", { name: "Seinen" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Voir les cartes du pack" }));
    expect(await screen.findByRole("dialog", { name: "Contenu du pack Seinen" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Boosters Zen" }));
    fireEvent.click(screen.getByRole("radio", { name: "Booster Zenkai" }));
    const dialog = screen.getByRole("dialog", { name: "Ouvrir Booster Zenkai" });
    expect(getGuestState().zen).toBe(500);
const buyButton = within(dialog).getByRole("button", { name: "Ouvrir x1 · 500 Zen" });
expect(buyButton).toBeEnabled();
fireEvent.click(buyButton);
expect(getGuestState().zen).toBe(200);
expect(getGuestState().xp).toBe(1250);
expect(getGuestState().levelRewards?.lastRewardedLevel).toBe(3);
expect(getGuestState().levelRewards?.boosters.classique).toBe(2);
expect(getGuestCollection()).toHaveLength(5);
expect(screen.getByText("15/20", { selector: "strong" })).toBeTruthy();
  });
it("rejects Zenkai purchases with insufficient Zen", () => {
  updateGuestState((state) => ({
    state: { ...state, zen: 0 },
    result: undefined,
  }));

  showPage();

  fireEvent.click(screen.getByRole("button", { name: "Boosters Zen" }));
  fireEvent.click(screen.getByRole("radio", { name: "Booster Zenkai" }));

  const dialog = screen.getByRole("dialog", { name: "Ouvrir Booster Zenkai" });

  fireEvent.click(within(dialog).getByRole("button", { name: "Ouvrir x1 · 500 Zen" }));

  expect(mocks.draw).not.toHaveBeenCalled();
  expect(getGuestState().zen).toBe(0);
  expect(getGuestCollection()).toHaveLength(0);
  expect(screen.getAllByText("15/20", { selector: "strong" })).toHaveLength(1);
  expect(mocks.error).toHaveBeenCalledWith(
    expect.stringMatching(/Il te faut 500 Zen/)
  );
});
    it("does not grant cards or debit Zen when purchase storage fails", () => {
    showPage();

    fireEvent.click(
      screen.getByRole("button", { name: "Boosters Zen" })
    );

    fireEvent.click(
      screen.getByRole("radio", { name: "Booster Zenkai" })
    );

    const dialog = screen.getByRole("dialog", {
      name: "Ouvrir Booster Zenkai",
    });

    const originalSetItem = Storage.prototype.setItem;

    const storageSpy = vi.spyOn(Storage.prototype, "setItem")
      .mockImplementation(function (this: Storage, key, value) {
        if (key === "zenkai_guest_collection") {
          throw new Error("Panne de sauvegarde simulée.");
        }

        originalSetItem.call(this, key, value);
      });

    try {
      fireEvent.click(
        within(dialog).getByRole("button", {
          name: "Ouvrir x1 · 500 Zen",
        })
      );

      expect(mocks.draw).toHaveBeenCalledTimes(1);
      expect(getGuestState().zen).toBe(500);
      expect(getGuestCollection()).toHaveLength(0);
      expect(getGuestState().xp).toBe(0);

      expect(mocks.error).toHaveBeenCalledWith(
        expect.stringMatching(/Sauvegarde de la collection impossible/)
      );
    } finally {
      storageSpy.mockRestore();
    }
  });


it("opens ten boosters from the mobile shortcut and tears on a horizontal gesture", async () => {
    vi.useFakeTimers();
    const { container, unmount } = showPage();
    try {
      fireEvent.click(screen.getByRole("button", { name: "Ouvrir x10" }));
     expect(mocks.draw).toHaveBeenCalledWith(expect.anything(), "shonen", 10, undefined, 0);
      const pack = screen.getByRole("button", { name: "Déchirer le booster" });
      fireEvent(pack, new MouseEvent("pointerdown", { bubbles: true, clientX: 10 }));
      fireEvent(pack, new MouseEvent("pointermove", { bubbles: true, clientX: 90 }));
      await act(async () => { await vi.advanceTimersByTimeAsync(600); });
      expect(container.querySelector(".pack-first-card img")).toHaveAttribute("src", "/image_39f4fe98.jpg");
      await act(async () => { await vi.advanceTimersByTimeAsync(1999); });

      expect(container.querySelector('.pack-opening-scene[data-state="tearing"]')).not.toBeNull();
      expect(screen.queryByRole("button", { name: "Retourner la carte" })).toBeNull();

      await act(async () => { await vi.advanceTimersByTimeAsync(1); });

      expect(container.querySelector(".pack-aura-canvas")).toBeNull();
      expect(container.querySelector(".opening-afterglow")).toBeNull();
      expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Full Skip" })).toBeTruthy();
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it("selects Shojo with the same frame as Shonen and carries its artwork through the opening", async () => {
    const { container } = showPage();
    const shojo = screen.getByAltText("Booster Shojo");
    const shonen = screen.getByAltText("Booster Shonen Mix");
    expect(shojo).toHaveAttribute("src", "/pack-shojo-aligned.png");
    expect(shojo.className).toBe(screen.getByAltText("Booster Seinen").className);
    expect(shojo.parentElement?.className).toContain("aspect-[2/3]");
    expect(shojo.parentElement?.className.replace(/ring-2.*$/, "").trim()).toBe(shonen.parentElement?.className.replace(/ring-2.*$/, "").trim());
    fireEvent.click(screen.getByRole("radio", { name: "Shojo" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Ouvrir Shojo" })).getByRole("button", { name: "Close" }));
    expect(screen.getByRole("radio", { name: "Shojo" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByAltText("Pochette Shojo")).toHaveClass("h-full", "w-full", "object-cover");
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir · Gratuit" }));
    await waitFor(() => expect(container.querySelectorAll(".pack-art-image")).toHaveLength(2), { timeout: 3000 });
    expect(container.querySelector(".pack-first-card img")).toHaveAttribute("src", "/card-back-shojo.png");
    await screen.findByRole("button", { name: "Retourner la carte" }, { timeout: 5000 });
    expect(container.querySelector(".flip-face img")).toHaveAttribute("src", "/card-back-shojo.png");
    expect(container.querySelector(".rarity-glow-layer")).toBeTruthy();
    expect(mocks.draw).toHaveBeenCalledWith(expect.anything(), "shojo", 1, undefined, 0);
  });

  it("uses the same selection template and framing for all eight packs", () => {
    showPage();
    fireEvent.click(screen.getByRole("button", { name: "Tous" }));
    const reference = screen.getByAltText("Booster Shonen Mix");
    const template = reference.parentElement!.className.replace(/ring-2.*$/, "").trim();
    for (const pack of PACKS) {
      const artwork = screen.getByAltText(`Booster ${pack.label}`);
      expect(artwork).toHaveAttribute("src", PACK_ARTWORK_BY_PACK[pack.id]);
      expect(artwork).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      expect(artwork.className).toBe(reference.className);
      expect(artwork.parentElement!.className.replace(/ring-2.*$/, "").trim()).toBe(template);
      expect(artwork.parentElement).toHaveClass("aspect-[2/3]", "w-full", "overflow-hidden", "mx-auto");
      const frame = artwork.parentElement!;
      const nameLabel = frame.nextElementSibling;
      const priceLabel = nameLabel?.nextElementSibling;
      expect(nameLabel?.textContent).toBe(pack.label);
      expect(nameLabel).toHaveClass("block");
      expect(nameLabel).not.toHaveClass("absolute");
      expect(priceLabel).toHaveClass("block");
      expect(priceLabel).not.toHaveClass("absolute");
      expect(priceLabel?.textContent).toMatch(pack.id === "duo" ? /^250 Zen$/ : pack.id === "zenkai" ? /^\d+ Zen$/ : /^Gratuit$/);
      fireEvent.click(artwork);
      const dialog = screen.getByRole("dialog", { name: `Ouvrir ${pack.label}` });
      if (pack.id === "duo") {
        for (const count of [1, 5, 10]) {
          const price = (count * 250).toLocaleString("fr-FR");
          const button = within(dialog).getByRole("button", {
            name: `Ouvrir x${count} · ${price} Zen`,
          });
          expect(button.hasAttribute("disabled")).toBe(false);
        }
        expect(within(dialog).queryByRole("button", {
          name: "Bientôt disponible",
        })).toBeNull();
      } else {
        expect(within(dialog).getByRole("button", { name: /Ouvrir x1 ·/ })).toBeTruthy();
      }
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    }
  });

  it.each([
    ["Seinen", "/card-back-seinen.png"],
    ["Sport", "/carte%20sport.jpg"],
    ["Antagoniste", "/card-back-antagoniste.png"],
    ["Protagoniste", "/card-back-protagoniste.png"],
  ])("keeps the %s card back from the tear through the 3D flip", async (pack, image) => {
    const { container } = showPage();
    if (pack === "Antagoniste") {
      const artwork = screen.getByAltText("Booster Antagoniste");
      expect(artwork).toHaveAttribute("src", "/pack-antagoniste-aligned.png");
      expect(artwork).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      expect(artwork.parentElement).toHaveClass("aspect-[2/3]", "overflow-hidden");
    }
    if (pack === "Protagoniste") {
      const artwork = screen.getByAltText("Booster Protagoniste");
      expect(artwork).toHaveAttribute("src", "/pack-protagoniste-v2.webp");
      expect(artwork).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      expect(artwork.parentElement).toHaveClass("aspect-[2/3]", "overflow-hidden");
      expect(artwork.parentElement?.className).toBe(screen.getByAltText("Booster Seinen").parentElement?.className);
    }
    fireEvent.click(screen.getByRole("radio", { name: pack }));
    fireEvent.click(within(screen.getByRole("dialog", { name: `Ouvrir ${pack}` })).getByRole("button", { name: "Close" }));
    if (pack === "Protagoniste") {
      expect(screen.getByAltText("Pochette Protagoniste")).toHaveAttribute("src", "/pack-protagoniste-v2.webp");
      expect(screen.getByAltText("Pochette Protagoniste")).toHaveClass("h-full", "w-full", "object-cover", "object-center");
    }
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir · Gratuit" }));
    await waitFor(() => expect(container.querySelector(".pack-first-card img")).toHaveAttribute("src", image), { timeout: 3000 });
    if (pack === "Sport") {
      expect(container.querySelector(".pack-first-card img")).toHaveClass("h-full", "w-full", "object-cover", "object-center", "rounded-[inherit]", "scale-[1.12]");
    }
    if (pack === "Antagoniste") {
      const images = container.querySelectorAll(".pack-art-image");
      expect(images).toHaveLength(2);
      images.forEach((artwork) => {
        expect(artwork).toHaveAttribute("src", "/pack-antagoniste-aligned.png");
        expect(artwork).toHaveClass("object-cover", "object-center");
        expect(artwork.closest(".pack-art")).toHaveClass("overflow-hidden");
      });
      expect(container.querySelector(".pack-first-card img")).toHaveClass("object-center", "rounded-[inherit]", "scale-[1.22]");
    }
    if (pack === "Protagoniste") {
      const images = container.querySelectorAll(".pack-art-image");
      expect(images).toHaveLength(2);
      images.forEach((artwork) => {
        expect(artwork).toHaveAttribute("src", "/pack-protagoniste-v2.webp");
        expect(artwork).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      });
      const back = container.querySelector(".pack-first-card img");
      expect(back).toHaveClass("h-full", "w-full", "object-cover", "object-center", "rounded-[inherit]");
      expect(back?.className).not.toMatch(/scale-/);
      expect(container.querySelector('img[src="/image_39f4fe98.jpg"]')).toBeNull();
    }
    await screen.findByRole("button", { name: "Retourner la carte" }, { timeout: 5000 });
    const back = container.querySelector(".flip-face img");
    expect(back).toHaveAttribute("src", image);
    if (pack === "Sport") {
      expect(back).toHaveClass("h-full", "w-full", "object-cover", "object-center", "rounded-[inherit]", "scale-[1.12]");
    }
    if (pack === "Antagoniste") {
      expect(back).toHaveClass("h-full", "w-full", "object-cover", "object-center", "rounded-[inherit]", "scale-[1.22]");
    }
    if (pack === "Protagoniste") {
      expect(back).toHaveClass("h-full", "w-full", "object-cover", "object-center", "rounded-[inherit]");
      expect(back?.className).not.toMatch(/scale-/);
    }
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(container.querySelector(".flip-inner")).toHaveClass("flipped");
    expect(container.querySelector(".flip-face img")).toBe(back);
    if (pack === "Protagoniste") {
      for (let i = 1; i < 5; i++) {
        fireEvent.click(screen.getByRole("button", { name: "Carte suivante" }));
        const nextBack = container.querySelector(".flip-face img");
        expect(nextBack).toHaveAttribute("src", image);
        expect(container.querySelector('img[src="/image_39f4fe98.jpg"]')).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
        expect(container.querySelector(".flip-face img")).toBe(nextBack);
      }
    }
  });

  it.each([5, 10])("marks only first new guest draws in a persisted %sx batch summary", async (count) => {
    addGuestCollectionCards([{ userCardId: "owned", card: cards[0]! }]);
    showPage();
    const inspector = screen.getByRole("complementary", { name: "Détails du booster" });
    fireEvent.click(within(inspector).getByRole("radio", { name: `${count}x` }));
    fireEvent.click(within(inspector).getByRole("button", { name: "Ouvrir · Gratuit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Full Skip" }, { timeout: 5000 }));
    expect(getSecretQuests().unlocked.includes("miracle")).toBe(count === 10);
    expect(screen.getAllByText("NOUVEAU")).toHaveLength(4);
    expect(screen.getAllByText("Carte 0")).toHaveLength(count);
    for (const element of screen.getAllByText("Carte 0")) {
      expect(within(element.closest(".animate-card-in") as HTMLElement).queryByText("NOUVEAU")).toBeNull();
    }
    expect(getGuestCollection()).toHaveLength(1 + count * 5);
    expect(screen.getByText(/Tirage local sauvegardé dans ta collection/)).toBeTruthy();
  });

  it("snapshots the local collection before opening and marks only the first new copy", async () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    addGuestCollectionCards([{ userCardId: "owned", card: cards[0]! }]);
    mocks.draw.mockReturnValue(["card-2", "card-0", "card-2", "card-1", "card-4"].map((id, i) => ({
      userCardId: `copy-${i}`,
      card: cards.find((card) => card.id === id)!,
    })));
    showPage();
    const open = await screen.findByRole("button", { name: /Ouvrir · Gratuit/ });
    await waitFor(() => expect(open).toBeEnabled());
    fireEvent.click(open);
    fireEvent.click(await screen.findByRole("button", { name: "Full Skip" }, { timeout: 5000 }));
    expect(getQuestState(null).boosters).toBe(1);
    expect(screen.getAllByText("NOUVEAU")).toHaveLength(3);
    const duplicates = screen.getAllByText("Carte 2");
    expect(duplicates).toHaveLength(2);
    expect(duplicates.filter((element) => within(element.closest(".animate-card-in") as HTMLElement).queryByText("NOUVEAU"))).toHaveLength(1);
    expect(getGuestCollection()).toHaveLength(6);
    expect(mocks.collection).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("débloque Double Miracle après un tirage connecté x10", async () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    mocks.draw.mockReturnValue(Array.from({ length: 50 }, (_, i) => ({
      userCardId: `copy-${i}`,
      card: cards[i === 0 || i === 1 ? 4 : 0]!,
    })));
    showPage();
    const inspector = screen.getByRole("complementary", { name: "Détails du booster" });
    const open = within(inspector).getByRole("button", { name: "Ouvrir · Gratuit" });
    await waitFor(() => expect(open).toBeEnabled());
    fireEvent.click(within(inspector).getByRole("radio", { name: "10x" }));
    fireEvent.click(open);
    await screen.findByRole("button", { name: "Full Skip" }, { timeout: 5000 });
    expect(getGuestCollection()).toHaveLength(50);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(getSecretQuests().unlocked).toContain("miracle");
  });

  it("does not draw when the local collection cannot be read", async () => {
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    localStorage.setItem("zenkai_guest_collection", "{");
    showPage();
    fireEvent.click(screen.getByRole("button", { name: /Ouvrir · Gratuit/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.draw).not.toHaveBeenCalled();
  });

    it("opens and persists cards locally for signed-in accounts without doubling XP", async () => {
    vi.spyOn(Date.prototype, "getHours").mockReturnValue(12);
    vi.spyOn(Date.prototype, "getMinutes").mockReturnValue(30);
    mocks.auth.session = { user: { id: "player" } };
    mocks.auth.guest = false;
    showPage();
    fireEvent.click(screen.getByRole("button", { name: /Ouvrir · Gratuit/ }));
    await screen.findByRole("button", { name: "Full Skip" }, { timeout: 5000 });
    expect(getGuestCollection()).toHaveLength(5);
    expect(getGuestState().xp).toBe(1250);
    expect(getGuestState().zen).toBe(700);
    expect(getGuestState().levelRewards?.lastRewardedLevel).toBe(3);
    expect(getGuestState().levelRewards?.boosters.classique).toBe(2);

    const beforeSummary = getGuestState();

    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));

    const xpSummary = await screen.findByRole("region", {
      name: "Bilan XP de l'ouverture",
    });

    expect(within(xpSummary).getByText(/1\s250 XP/)).toBeTruthy();
    expect(within(xpSummary).getByText("Niveau 1 → 3")).toBeTruthy();
    expect(within(xpSummary).getByText("+200 Zen")).toBeTruthy();
    expect(within(xpSummary).getByText("+2 × Booster classique")).toBeTruthy();

    expect(getGuestState()).toEqual(beforeSummary);
    expect(getQuestState(null).boosters).toBe(1);
    expect(getQuestState("player").boosters).toBe(0);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each([
    ["rare", "Rare", 310],
    ["epique", "Épique", 410],
    ["legendaire", "Légendaire", 610],
  ] as const)(
    "opens the %s reward from the inventory",
    async (booster, label, expectedXp) => {
      vi.spyOn(Date.prototype, "getHours").mockReturnValue(12);
      vi.spyOn(Date.prototype, "getMinutes").mockReturnValue(30);
      vi.spyOn(Math, "random").mockReturnValue(0);

      const realGuest = await vi.importActual<
        typeof import("@/lib/guest")
      >("@/lib/guest");

      const rewardCatalog: Card[] = [
        ...Array.from({ length: 5 }, (_, i): Card => ({
          id: `common-reward-${i}`,
          name: `Commune ${i}`,
          title: "",
          description: "",
          rarity: "commune",
          sort_order: i,
          category: "shonen",
        })),
        {
          id: `guaranteed-${booster}`,
          name: `Carte ${label}`,
          title: "",
          description: "",
          rarity: booster,
          sort_order: 10,
          category: "shonen",
        },
      ];

      mocks.draw.mockImplementation(
        (...args: Parameters<typeof realGuest.createLocalGuestDraw>) =>
          realGuest.createLocalGuestDraw(
            rewardCatalog,
            args[1],
            args[2],
            [],
            args[4],
            args[5],
            args[6]
          )
      );

      updateGuestState((state) => ({
        state: {
          ...state,
          levelRewards: {
            lastRewardedLevel: 1,
            boosters: { [booster]: 1 },
            cosmetics: [],
            showcaseSlots: 0,
          },
          boosterStock: {
            count: 10,
            updatedAt: Date.now(),
          },
        },
        result: undefined,
      }));

      const { container } = showPage();
      fireEvent.click(screen.getByRole("radio", { name: "Shojo" }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "Ouvrir Shojo" })).getByRole("button", { name: "Close" }));

      const inventory = await screen.findByRole("region", {
        name: "Boosters de récompense",
      });

      expect(within(inventory).getByRole("heading", {
        name: `Booster ${label}`,
      })).toBeTruthy();

      expect(within(inventory).getByText(
        `${label} ou supérieure garantie`
      )).toBeTruthy();

      const before = getGuestState();

      const openOne = within(inventory).getByRole("button", {
        name: /^Ouvrir ×1 Booster /,
      });

      const openFive = within(inventory).getByRole("button", {
        name: /^Ouvrir ×5 Booster /,
      });

      const openTen = within(inventory).getByRole("button", {
        name: /^Ouvrir ×10 Booster /,
      });

      expect(openOne).toHaveProperty("disabled", false);
      expect(openFive).toHaveProperty("disabled", true);
      expect(openTen).toHaveProperty("disabled", true);

      fireEvent.click(openOne);

      await waitFor(() => expect(container.querySelectorAll(".pack-art-image")).toHaveLength(2), { timeout: 3000 });
      container.querySelectorAll(".pack-art-image").forEach(image => {
        expect(image).toHaveAttribute("src", PACK_ARTWORK_BY_PACK.shonen);
      });

      await screen.findByRole("button", {
        name: "Full Skip",
      }, { timeout: 5000 });

      expect(container.querySelector(".flip-face img")).toBeTruthy();
      expect(container.querySelector(".flip-face img")).not.toHaveAttribute("src", "/card-back-shojo.png");

      expect(mocks.draw).toHaveBeenCalledWith(
        cards, "shonen", 1, undefined,
        0, undefined, booster
      );

      const after = getGuestState();

      expect(after.rows).toHaveLength(5);
      expect(after.rows.some(
        row => row.card_id === `guaranteed-${booster}`
      )).toBe(true);

      expect(after.levelRewards?.boosters[booster] ?? 0)
        .toBe(0);

      expect(after.boosterStock?.count)
        .toBe(before.boosterStock?.count);

      expect(after.xp - before.xp).toBe(expectedXp);

      expect(after.zen).toBe(
        before.zen + (booster === "legendaire" ? 100 : 0)
      );

      fireEvent.click(screen.getByRole("button", {
        name: "Full Skip",
      }));

      const summary = await screen.findByRole("region", {
        name: "Bilan XP de l'ouverture",
      });

      expect(within(summary).getByText(
        `+${expectedXp} XP`
      )).toBeTruthy();

      if (booster === "legendaire") {
        expect(within(summary).getByText(
          "Niveau 1 → 2"
        )).toBeTruthy();

        expect(within(summary).getByText(
          "+100 Zen"
        )).toBeTruthy();

        expect(within(summary).getByText(
          "+1 × Booster classique"
        )).toBeTruthy();
      }

      expect(getGuestState()).toEqual(after);
      expect(mocks.rpc).not.toHaveBeenCalled();
      expect(mocks.from).not.toHaveBeenCalled();
    }
  );


  it.each([false, true])(
    "activates a Mythic seal from the inventory (duplicate: %s)",
    async (duplicate) => {
      vi.spyOn(Date.prototype, "getHours").mockReturnValue(12);
      vi.spyOn(Date.prototype, "getMinutes").mockReturnValue(30);
      vi.spyOn(Math, "random").mockReturnValue(0);

      const mythic = cards.find(
        card => card.rarity === "mythique"
      )!;

      updateGuestState(state => ({
        state: {
          ...state,
          levelRewards: {
            lastRewardedLevel: 1,
            boosters: { sceau_mythique: 1 },
            cosmetics: [],
            showcaseSlots: 0,
          },
          boosterStock: {
            count: 10,
            updatedAt: Date.now(),
          },
          pityByAccount: {
            guest: 249,
          },
        },
        result: undefined,
      }));

      if (duplicate) {
        addGuestCollectionCards([
          { userCardId: "existing-mythic", card: mythic },
        ]);
      }

      showPage();

      const inventory = await screen.findByRole("region", {
        name: "Boosters de récompense",
      });

      expect(within(inventory).getByRole("heading", {
        name: "Sceau Mythique",
      })).toBeTruthy();

      expect(within(inventory).getByText(
        "1 carte Mythique garantie"
      )).toBeTruthy();

      const before = getGuestState();
      const questsBefore = getQuestState(null);
      const secretsBefore = getSecretQuests();

      fireEvent.click(within(inventory).getByRole("button", {
        name: "Activer le Sceau Mythique",
      }));

      await screen.findByRole("button", {
        name: "Full Skip",
      }, { timeout: 5000 });

      const after = getGuestState();

      expect(after.rows).toHaveLength(
        before.rows.length + 1
      );

      expect(after.rows.at(-1)?.card_id).toBe(mythic.id);

      expect(after.levelRewards?.boosters.sceau_mythique ?? 0)
        .toBe(0);

      expect(after.xp - before.xp)
        .toBe(duplicate ? 0 : 800);

      expect(after.zen - before.zen)
        .toBe(duplicate ? 0 : 100);

      expect(after.boosterStock).toEqual(before.boosterStock);
      expect(after.pityByAccount).toEqual(before.pityByAccount);

      expect(getQuestState(null).boosters)
        .toBe(questsBefore.boosters);

      expect(getSecretQuests()).toEqual(secretsBefore);

      expect(mocks.draw).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", {
        name: "Full Skip",
      }));

      const summary = await screen.findByRole("region", {
        name: "Bilan XP de l'ouverture",
      });

      expect(within(summary).getByText(
        "Bilan du Sceau Mythique"
      )).toBeTruthy();

      expect(within(summary).getByText(
        "Activation du Sceau Mythique"
      )).toBeTruthy();

      expect(within(summary).queryByText(
        /Ouverture de .* booster/
      )).toBeNull();

      if (!duplicate) {
        expect(within(summary).getByText(
          "Niveau 1 → 2"
        )).toBeTruthy();

        expect(within(summary).getByText(
          "+100 Zen"
        )).toBeTruthy();

        expect(within(summary).getByText(
          "+1 × Booster classique"
        )).toBeTruthy();
      }

      expect(getGuestState()).toEqual(after);

      fireEvent.click(screen.getByRole("button", {
        name: "Retour aux boosters",
      }));

      await waitFor(() => {
        expect(screen.queryByRole("button", {
          name: "Activer le Sceau Mythique",
        })).toBeNull();
      });

      expect(mocks.rpc).not.toHaveBeenCalled();
      expect(mocks.from).not.toHaveBeenCalled();
    }
  );

});


 // Simulation des abonnements apres la beta.
 // Le verrou reel reste actif dans le code de production.
vi.mock("@/lib/subscription-policy", () => ({
  SUBSCRIPTIONS_ENABLED: true,
}));


describe("Secret drop rates", () => {
  it("announces the Duo Secrete only when active in the official Duo pack", () => {
    const { rerender } = render(<BoosterDropRates pack="duo" official />);
    expect(screen.queryByText("Duo Secrète")).toBeNull();
    rerender(<BoosterDropRates pack="duo" official duoSecretAvailable />);
    expect(screen.getByText("Duo Secrète")).toBeTruthy();
    expect(screen.getByText("0,0005 % par tentative")).toBeTruthy();
    rerender(<BoosterDropRates pack="zenkai" official duoSecretAvailable />);
    expect(screen.queryByText("Duo Secrète")).toBeNull();
  });
  it.each(["shonen", "protagoniste", "antagoniste", "zenkai"] as const)("displays the correct secret rate for %s", (pack) => {
    render(<BoosterDropRates pack={pack} official />);
    expect(screen.getByText(pack === "zenkai" ? "0,006 %" : pack === "shonen" ? "0,003 %" : pack === "protagoniste" ? "0,002 %" : "0,001 %")).toBeTruthy();
  });
  it("hides secret rates for ineligible packs", () => {
    render(<BoosterDropRates pack="seinen" official />);
    expect(screen.queryByText("0,001 %")).toBeNull();
    expect(screen.queryByText("0,002 %")).toBeNull();
    expect(screen.queryByText("0,003 %")).toBeNull();
    expect(screen.queryByText("0,004 %")).toBeNull();
    expect(screen.queryByText("0,006 %")).toBeNull();
  });
  it("hides secret rates outside official mode", () => {
    render(<BoosterDropRates pack="zenkai" />);
    expect(screen.queryByText("0,002 %")).toBeNull();
    expect(screen.queryByText("0,003 %")).toBeNull();
    expect(screen.queryByText("0,004 %")).toBeNull();
    expect(screen.queryByText("0,006 %")).toBeNull();
  });
});
