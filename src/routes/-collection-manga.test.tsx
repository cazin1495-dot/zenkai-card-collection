import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { type Card } from "@/lib/cards";
import { MANGA_METADATA } from "@/lib/manga-metadata";
import type { MangaCatalogue } from "@/lib/manga.beta2";
import { CollectionPage } from "./-collection-page";

const fixtures = vi.hoisted(() => ({
  user: "player-a",
  mangaError: false,
  placeholder: false,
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
  useAuth: () => ({ session: { user: { id: fixtures.user } }, guest: false }),
}));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards"] },
  collectionQuery: () => ({ queryKey: ["collection"] }),
}));
vi.mock("@/lib/game", () => ({ gameQuery: () => ({ queryKey: ["game"] }) }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data:
      queryKey[0] === "beta2-manga" ? mangaData(queryKey[1]) : queryKey[0] === "cards"
        ? fixtures.catalogueState === "ready"
          ? fixtures.freshCards ?? cards
          : undefined
        : queryKey[0] === "collection" ||
          (queryKey[0] === "guest-collection" && fixtures.localOwned)
          ? copies
          : queryKey[0] === "guest-plus"
            ? { active: false }
            : undefined,
    isError: queryKey[0] === "beta2-manga" ? fixtures.mangaError : queryKey[0] === "cards" && fixtures.catalogueState === "error",
    isPlaceholderData: queryKey[0] === "beta2-manga" && fixtures.placeholder,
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


vi.mock("@/lib/manga-preview", () => ({ mangaPreviewEnabled: true }));
function mangaData(user: string | undefined): MangaCatalogue {
  return { enabled: true, rank: 1, cards: [
    { card: MANGA_METADATA[5]!, issued: 1, serial: user === "player-a" ? 1 : null, packs: ["shonen", "protagoniste"] },
    { card: MANGA_METADATA[6]!, issued: 0, serial: null, packs: ["shonen"] },
  ] };
}
const rudo = () => screen.queryByRole("img", { name: /Rudo Surebrec/i });
describe("Collection Manga Beta2", () => {
  beforeEach(() => { vi.stubEnv("MODE", "beta2"); });
  afterEach(() => { vi.unstubAllEnvs(); fixtures.user = "player-a"; fixtures.mangaError = false; fixtures.placeholder = false; });
  it("affiche la possession et le compteur sans actions de transaction", () => {
    render(<CollectionPage />);
    expect(rudo()).toBeVisible();
    const card = rudo()!.closest("article")!;
    expect(within(card).getByText("001 / 050")).toBeVisible();
    const zoom = within(card).getByRole("button", {name: "Agrandir Rudo Surebrec"});
    expect(zoom.firstElementChild).toHaveClass("aspect-[2.5/3.5]", "w-full");
    expect(rudo()).toHaveClass("object-contain");
    expect(within(card).getByRole("progressbar", {name: "Exemplaires distribués"})).toHaveAttribute("aria-valuenow", "1");
    expect(within(card).queryByRole("button", {name: /vendre|recycler|échanger/i})).toBeNull();
    fireEvent.click(zoom);
    const dialog = screen.getByRole("dialog", {name: "Rudo Surebrec"});
    const enlarged = within(dialog).getByRole("img", {name: "Rudo Surebrec"});
    expect(enlarged).toBeVisible();
    expect(enlarged).toHaveClass("object-contain");
    expect(enlarged.parentElement).toHaveClass("aspect-[2/3]");
    expect(within(dialog).getByText("001 / 050")).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", {name: "Close"}));
    expect(screen.getByRole("button", { name: "Toutes 3" })).toBeVisible();
    expect(screen.queryByRole("img", { name: "Roronoa Zoro" })).toBeNull();
  });
  it("combine rarete, recherche et categorie", () => {
    render(<CollectionPage />);
    fireEvent.click(screen.getByRole("button", { name: "Manga 1" }));
    expect(screen.queryAllByTestId("collection-card")).toHaveLength(0);
    expect(rudo()).toBeVisible();
    const search = screen.getByPlaceholderText(/Rechercher par nom/);
    fireEvent.change(search, { target: { value: "Gachiakuta" } });
    expect(rudo()).toBeVisible();
    fireEvent.change(search, { target: { value: "inexistant" } });
    expect(rudo()).toBeNull();
    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Sport" }));
    expect(rudo()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Shonen" }));
    expect(rudo()).toBeVisible();
  });
  it("respecte le catalogue et les doublons", () => {
    render(<CollectionPage />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Afficher aussi les cartes non obtenues" }));
    const unowned = screen.getByRole("img", { name: "Roronoa Zoro" });
    expect(unowned).toBeVisible();
    expect(unowned).toHaveClass("object-contain");
    expect(unowned.parentElement?.parentElement).toHaveClass("aspect-[2.5/3.5]", "w-full");
    expect(within(unowned.closest("article")!).queryByRole("button", {name: /Agrandir/})).toBeNull();
    expect(within(unowned.closest("article")!).getByText("Non possédée")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Doublons uniquement" }));
    expect(rudo()).toBeNull();
  });
  it("isole les possessions lors du changement de compte", () => {
    const view = render(<CollectionPage />);
    expect(rudo()).toBeVisible();
    fixtures.user = "player-b";
    view.rerender(<CollectionPage />);
    expect(rudo()).toBeNull();
  });
  it.each(["error", "placeholder"])("ignore les donnees Manga non fiables: %s", (state) => {
    fixtures.mangaError = state === "error";
    fixtures.placeholder = state === "placeholder";
    render(<CollectionPage />);
    expect(rudo()).toBeNull();
  });
});
