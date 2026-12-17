import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnimeAlbum } from "./AnimeAlbum";
import { getGuestBalance } from "@/lib/guest-collection";
import type { Card } from "@/lib/cards";

vi.mock("@/components/Transcendance", () => ({
  InspectableCard: ({ card }: { card: Card }) => <div>{card.name}</div>,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const cards: Card[] = [
  {
    id: "a",
    name: "Alpha",
    title: "",
    description: "",
    rarity: "rare",
    sort_order: 0,
    series: "Série A",
    image_url: "/alpha.png",
  },
  {
    id: "b",
    name: "Bêta",
    title: "",
    description: "",
    rarity: "mythique",
    sort_order: 1,
    series: "Série A",
    image_url: "/beta.png",
  },
  {
    id: "c",
    name: "Gamma",
    title: "",
    description: "",
    rarity: "commune",
    sort_order: 2,
    series: "Série B",
  },
];

describe("anime album", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("counts unique owned ids, locks missing cards and claims a completed series once", () => {
    const copies = [
      { card_id: "a", transcended: false },
      { card_id: "a", transcended: true },
    ];
    const { rerender, unmount } = render(
      <AnimeAlbum cards={cards} copies={copies} userId={null} />,
    );
    expect(screen.getByRole("button", { name: /Série A.*1 \/ 2 cartes débloquées/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Série A/ }));
    const series = screen.getByRole("heading", { name: "Série A" }).closest("section")!;
    expect(within(series).getByText("1 / 2 cartes débloquées")).toBeTruthy();
    expect(within(series).getByText("Mythique · Verrouillée")).toBeTruthy();
    expect(within(series).getByRole("button", { name: /Réclamer la récompense 100 %/ })).toBeDisabled();
    rerender(
      <AnimeAlbum
        cards={cards}
        copies={[...copies, { card_id: "b", transcended: false }]}
        userId={null}
      />,
    );
    fireEvent.click(within(series).getByRole("button", { name: /Réclamer la récompense 100 %/ }));
    expect(getGuestBalance()).toBe(1100);
    expect(within(series).getByRole("button", { name: "Réclamée · Titre Maître Série A" })).toBeDisabled();
    unmount();
    render(
      <AnimeAlbum
        cards={cards}
        copies={[...copies, { card_id: "b", transcended: false }]}
        userId={null}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Série A/ }));
    expect(screen.getByRole("button", { name: "Réclamée · Titre Maître Série A" })).toBeDisabled();
  });

  it("recherche les animes et affiche seulement l'album sélectionné, puis revient à la liste", () => {
    render(<AnimeAlbum cards={cards} copies={[]} userId={null} />);
    expect(screen.queryByText("Alpha")).toBeNull();
    expect(screen.getByRole("button", { name: /Série B.*0 \/ 1 cartes débloquées/ })).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Rechercher un anime" }), {
      target: { value: "serie b" },
    });
    expect(screen.queryByRole("button", { name: /Série A/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Série B/ }));
    expect(screen.getByRole("heading", { name: "Série B" })).toBeTruthy();
    expect(screen.getByText("Gamma")).toBeTruthy();
    expect(screen.queryByText("Alpha")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "← Retour à la liste des animes" }));
    expect(screen.getByRole("searchbox", { name: "Rechercher un anime" })).toHaveValue("serie b");
    expect(screen.getByRole("button", { name: /Série B/ })).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Rechercher un anime" }), {
      target: { value: "introuvable" },
    });
    expect(screen.getByText("Aucun anime ne correspond à la recherche.")).toBeTruthy();
  });

  it("sorts album cards from highest to lowest rarity without changing catalogue order", () => {
    const rarities = ["commune", "rare", "mythique", "duo", "non_commune", "transcendance", "epique", "legendaire", "rare"] as const;
    const catalogue: Card[] = rarities.map((rarity, index) => ({ id: `sort-${index}`, name: `Personnage ${index}`, title: "", description: "", rarity: rarity === "transcendance" ? "mythique" : rarity, ...(rarity === "transcendance" ? { transcendance_series_number: "TR-TEST" } : {}), sort_order: index, series: "Tri album" }));
    const original = catalogue.map(card => card.id);
    render(<AnimeAlbum cards={catalogue} copies={[]} userId={null} />);
    fireEvent.click(screen.getByRole("button", { name: /Tri album/ }));
    expect(screen.getAllByText(/^Personnage [0-9]+$/).map(node => node.textContent)).toEqual([5, 3, 2, 7, 6, 1, 8, 4, 0].map(index => `Personnage ${index}`));
    expect(catalogue.map(card => card.id)).toEqual(original);
  });

  function simulateViewport(initialTop: number, initialScroll: number) {
    let top = initialTop;
    vi.stubGlobal("scrollY", initialScroll);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
      x: 0, y: top, top, left: 0, right: 100, bottom: top + 100,
      width: 100, height: 100, toJSON: () => ({}),
    }));
    return (nextTop: number, nextScroll: number) => {
      top = nextTop;
      vi.stubGlobal("scrollY", nextScroll);
    };
  }

  function albumButton(index: number) {
    return screen.getByRole("button", { name: new RegExp(cards[index]!.series!) });
  }

  function backToAlbums() {
    fireEvent.click(screen.getByRole("button", { name: /Retour/ }));
  }

  it("restaure la position relative de l'album apres remontage de la grille", () => {
    const viewport = simulateViewport(180, 700);
    render(<AnimeAlbum cards={cards} copies={[]} userId={null} />);
    expect(window.scrollTo).not.toHaveBeenCalled();
    fireEvent.click(albumButton(2));
    expect(window.scrollTo).toHaveBeenNthCalledWith(1, { top: 0, behavior: "instant" });
    // La page de detail a une hauteur differente : scroll et position ont change.
    viewport(760, 120);
    backToAlbums();
    expect(window.scrollTo).toHaveBeenCalledTimes(2);
    expect(window.scrollTo).toHaveBeenNthCalledWith(2, { top: 700, behavior: "instant" });
  });

  it("conserve la recherche et rend le focus a l'album consulte", () => {
    const viewport = simulateViewport(100, 300);
    render(<AnimeAlbum cards={cards} copies={[]} userId={null} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Rechercher un anime" }), {
      target: { value: "serie b" },
    });
    fireEvent.click(albumButton(2));
    viewport(250, 150);
    backToAlbums();
    expect(screen.getByRole("searchbox", { name: "Rechercher un anime" })).toHaveValue("serie b");
    expect(screen.queryByRole("button", { name: new RegExp(cards[0]!.series!) })).toBeNull();
    expect(document.activeElement).toBe(albumButton(2));
    expect(window.scrollTo).toHaveBeenNthCalledWith(2, { top: 300, behavior: "instant" });
  });

  it("memorise une nouvelle position pour chaque ouverture successive", () => {
    const viewport = simulateViewport(100, 400);
    render(<AnimeAlbum cards={cards} copies={[]} userId={null} />);
    fireEvent.click(albumButton(0));
    expect(window.scrollTo).toHaveBeenNthCalledWith(1, { top: 0, behavior: "instant" });
    viewport(450, 50);
    backToAlbums();
    expect(window.scrollTo).toHaveBeenNthCalledWith(2, { top: 400, behavior: "instant" });
    expect(document.activeElement).toBe(albumButton(0));

    viewport(220, 900);
    fireEvent.click(albumButton(2));
    expect(window.scrollTo).toHaveBeenNthCalledWith(3, { top: 0, behavior: "instant" });
    viewport(1020, 100);
    backToAlbums();
    expect(window.scrollTo).toHaveBeenNthCalledWith(4, { top: 900, behavior: "instant" });
    expect(window.scrollTo).toHaveBeenCalledTimes(4);
    expect(document.activeElement).toBe(albumButton(2));
  });

  it("ne demande jamais un defilement negatif apres un changement de disposition", () => {
    const viewport = simulateViewport(600, 0);
    render(<AnimeAlbum cards={cards} copies={[]} userId={null} />);
    fireEvent.click(albumButton(0));
    viewport(100, 0);
    backToAlbums();
    expect(window.scrollTo).toHaveBeenNthCalledWith(2, { top: 0, behavior: "instant" });
  });
});
