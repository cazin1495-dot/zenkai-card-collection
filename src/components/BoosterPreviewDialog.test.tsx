
import { resolveCardIllustration } from "./AnimeCard";
import {
  customTranscendanceAsCard,
  customTranscendanceInPack,
} from "@/lib/transcendance-cards";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { applyRemoteRarityOverrides, DEMON_SLAYER_MYTHIC_CARDS, normalizeCatalogCard, type Card, type PackId } from "@/lib/cards";
import { BoosterPreviewDialog } from "./BoosterPreviewDialog";
import { CUSTOM_TRANSCENDANCE_CARDS, type CustomTranscendanceCard } from "@/lib/transcendance-cards";

const saveRarityOverride = vi.hoisted(() => vi.fn());
vi.mock("@/lib/rarity-overrides", () => ({ saveRarityOverride }));

const cards: Card[] = [
  { id: "common", name: "Héros", title: "Shonen", rarity: "commune", description: "", sort_order: 1, category: "shonen" },
  { id: "mythic", name: "Rival", title: "Shonen", rarity: "mythique", description: "", sort_order: 2, category: "shonen" },
  { id: "other-pack", name: "Autre", title: "Seinen", rarity: "legendaire", description: "", sort_order: 3, category: "seinen" },
  normalizeCatalogCard({
    id: "goku-black",
    name: "Goku Black",
    title: "Dragon Ball Super",
    rarity: "rare",
    description: "",
    sort_order: 4,
    category: "seinen",
  }),
];

function PreviewHarness({ customCards, pack = "shonen", catalog = cards, ownedCardIds = new Set([...CUSTOM_TRANSCENDANCE_CARDS, ...(customCards ?? [])].map((card) => card.id)) }: { customCards?: readonly CustomTranscendanceCard[]; pack?: PackId; catalog?: Card[]; ownedCardIds?: ReadonlySet<string> | null }) {
  const [open, setOpen] = useState(false);
  return (
    <BoosterPreviewDialog
      cards={catalog}
      pack={pack}
      packLabel={pack === "antagoniste" ? "Antagoniste" : pack === "protagoniste" ? "Protagoniste" : "Shonen Mix"}
      {...(customCards === undefined ? {} : { customCards })}
      ownedCardIds={ownedCardIds}
      open={open}
      onOpenChange={setOpen}
    />
  );
}


function showAllPreviewCards() {
  let next = screen.queryByRole("button", { name: "Afficher plus (+24)" });
  while (next) {
    const count = screen.getByRole("dialog").querySelectorAll("article").length;
    fireEvent.click(next);
    expect(screen.getByRole("dialog").querySelectorAll("article").length).toBeGreaterThan(count);
    next = screen.queryByRole("button", { name: "Afficher plus (+24)" });
  }
}

describe("booster content preview", () => {

  it("opens without focusing the search input", async () => {
    render(<PreviewHarness pack="shojo" />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    const search = screen.getByLabelText(
      "Rechercher un personnage ou un anime"
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", {
        name: /Contenu du pack/,
      })).toHaveFocus();
    });

    expect(search).not.toHaveFocus();
  });

  it("provides a permanent close button outside the scrolling area", async () => {
    render(<PreviewHarness pack="shojo" />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    const search = screen.getByLabelText(
      "Rechercher un personnage ou un anime"
    );

    const close = screen.getByRole("button", {
      name: "Fermer l'aperçu",
    });

    expect(search.closest(".booster-preview-scroll"))
      .not.toBeNull();

    expect(close.closest(".booster-preview-scroll"))
      .toBeNull();

    fireEvent.click(close);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });


  it("shows standard cards without any Transcendance in Duo", () => {
    const exclusive: CustomTranscendanceCard = {
      ...CUSTOM_TRANSCENDANCE_CARDS[0]!,
      pack_ids: ["duo"],
    };

    render(<PreviewHarness
      pack="duo"
      catalog={[
        ...cards.slice(0, 3),
        {
          ...cards[0]!,
          id: "duo-forbidden-tr",
          name: "Forbidden Transcendance",
          rarity: "transcendance",
        } as unknown as Card,
      ]}
      customCards={[exclusive]}
    />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    expect(screen.getByRole("dialog").querySelectorAll("article")).toHaveLength(3);
    expect(screen.queryByRole("button", {
      name: /^Transcendance/,
    })).toBeNull();
    expect(screen.queryByText("Forbidden Transcendance")).toBeNull();
  });

  afterEach(() => {
    cleanup();
    localStorage.removeItem("zenkai:favorite-cards");
    act(() => {
      localStorage.removeItem("zenkai_admin_rarity_overrides");
      applyRemoteRarityOverrides({});
    });
    vi.restoreAllMocks();
  });

     it("renders at most 24 cards per batch with eager, asynchronous images", () => {
    const catalog: Card[] = Array.from({ length: 55 }, (_, index) => ({
      id: `page-${index}`,
      name: `Carte ${index}`,
      title: "",
      rarity: "rare",
      description: "",
      sort_order: index,
      category: "seinen",
      image_url: `/card-${index}.jpg`,
    }));

    const expectedTotal = catalog.length + CUSTOM_TRANSCENDANCE_CARDS.length;

    render(<PreviewHarness catalog={catalog} customCards={[]} />);
    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    const images = () =>
      screen.getByRole("dialog").querySelectorAll("article img");

    const articles = () =>
      screen.getByRole("dialog").querySelectorAll("article");

    expect(articles()).toHaveLength(24);
    expect(images()).toHaveLength(24);

    fireEvent.click(screen.getByRole("button", {
      name: "Afficher plus (+24)",
    }));

    expect(articles()).toHaveLength(48);
    expect(images()).toHaveLength(48);

    while (articles().length < expectedTotal) {
      const previousCount = articles().length;

      fireEvent.click(screen.getByRole("button", {
        name: "Afficher plus (+24)",
      }));

      expect(articles()).toHaveLength(
        Math.min(previousCount + 24, expectedTotal),
      );
    }

    expect(articles()).toHaveLength(expectedTotal);
    expect(images()).toHaveLength(expectedTotal);

    for (const image of images()) {
      expect(image).toHaveAttribute("loading", "eager");
      expect(image).toHaveAttribute("fetchpriority", "auto");
      expect(image).toHaveAttribute("decoding", "async");
    }

    const sources = Array.from(images(), (image) =>
      image.getAttribute("src"),
    );

    expect(new Set(sources).size).toBe(expectedTotal);

    expect(screen.queryByRole("button", {
      name: "Afficher plus (+24)",
    })).toBeNull();
  }, 15000);

     it("resets the batch when the rarity, favorites, pack or dialog changes", () => {
    const catalog: Card[] = Array.from({ length: 50 }, (_, index) => ({
      id: `page-${index}`,
      name: `Carte ${index}`,
      title: "",
      rarity: "rare",
      description: "",
      sort_order: index,
      category: "seinen",
      image_url: `/card-${index}.jpg`,
    }));

    localStorage.setItem(
      "zenkai:favorite-cards",
      JSON.stringify(catalog.map((card) => card.id)),
    );

    const { rerender } = render(
      <PreviewHarness catalog={catalog} customCards={[]} />,
    );

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    const showMore = () => fireEvent.click(screen.getByRole("button", {
      name: "Afficher plus (+24)",
    }));

    const images = () =>
      screen.getByRole("dialog").querySelectorAll("article img");

    expect(images()).toHaveLength(24);

    showMore();
    expect(images()).toHaveLength(48);

    fireEvent.click(screen.getByRole("button", {
      name: /^Rare/,
    }));

    expect(images()).toHaveLength(24);

    showMore();
    expect(images()).toHaveLength(48);

    fireEvent.click(screen.getByRole("button", {
      name: "★ Mes favoris (50)",
    }));

    expect(images()).toHaveLength(24);

    showMore();
    expect(images()).toHaveLength(48);

    rerender(
      <PreviewHarness catalog={catalog} customCards={[]} pack="seinen" />,
    );

    expect(images()).toHaveLength(24);

    showMore();
    expect(images()).toHaveLength(48);

    fireEvent.click(screen.getByRole("button", {
      name: "Close",
    }));

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    expect(images()).toHaveLength(24);
  }, 15000);

  it("finds distant characters and anime without case or accent sensitivity and adds favorites", () => {
    const catalog: Card[] = Array.from({ length: 55 }, (_, index) => ({
      id: `search-${index}`,
      name: index === 54 ? "Éowyn" : `Personnage ${index}`,
      series: index === 54 ? "L'Épopée" : "Autre série",
      title: index === 53 ? "Série du Crépuscule" : "",
      rarity: "rare",
      description: "",
      sort_order: index,
      category: "shonen",
    }));
    render(<PreviewHarness catalog={catalog} customCards={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    expect(screen.queryByText("Éowyn")).toBeNull();
    const search = screen.getByLabelText("Rechercher un personnage ou un anime");
    fireEvent.change(search, { target: { value: "  eOWYN  " } });
    expect(screen.getByText("Éowyn")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Éowyn aux favoris" }));
    fireEvent.click(screen.getByRole("button", { name: "★ Mes favoris (1)" }));
    fireEvent.change(search, { target: { value: "EPOPEE" } });
    expect(screen.getByText("Éowyn")).toBeTruthy();
    fireEvent.change(search, { target: { value: "crépuscule" } });
    expect(screen.getByText(/Aucune carte ne correspond à cette recherche/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "★ Mes favoris (1)" }));
    expect(screen.getByText("Personnage 53")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(search).toHaveValue("");
    expect(screen.getByRole("button", { name: "Effacer la recherche" })).toBeDisabled();
  });

   it("resets pagination on every search change, clear and pack change", () => {
    const catalog: Card[] = Array.from({ length: 55 }, (_, index) => ({
      id: `search-page-${index}`, name: `Héros ${index}`, series: "Épopée", title: "",
      rarity: "rare", description: "", sort_order: index, category: "seinen",
      image_url: `/search-${index}.jpg`,
    }));
    const { rerender } = render(<PreviewHarness catalog={catalog} customCards={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const articles = () => screen.getByRole("dialog").querySelectorAll("article");
    const showMore = () => fireEvent.click(screen.getByRole("button", { name: "Afficher plus (+24)" }));
    const search = screen.getByLabelText("Rechercher un personnage ou un anime");
    showMore();
    expect(articles()).toHaveLength(48);
    fireEvent.change(search, { target: { value: "heros" } });
    expect(articles()).toHaveLength(24);
    showMore();
    expect(articles()).toHaveLength(48);
    fireEvent.change(search, { target: { value: "HÉROS" } });
    expect(articles()).toHaveLength(24);
    showMore();
    rerender(<PreviewHarness catalog={catalog} customCards={[]} pack="seinen" />);
    expect(articles()).toHaveLength(24);
    showMore();
    fireEvent.click(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(articles()).toHaveLength(24);
  }, 15000);

  it.each(CUSTOM_TRANSCENDANCE_CARDS)(
    "preserves the original illustration of $name",
    (entry) => {
      const card = customTranscendanceAsCard(entry);
      expect(resolveCardIllustration(card, false, true))
        .toBe(entry.image_url);
    }
  );

  it("preserves pack assignments for the five new Transcendances", () => {
    const ids = [
      "okarun-turbo-granny-transcendance",
      "kaneki-kakuja-transcendance",
      "asta-black-asta-transcendance",
      "guts-berserker-transcendance",
      "rimuru-roi-demon-transcendance",
    ];

    for (const id of ids) {
      const entry = CUSTOM_TRANSCENDANCE_CARDS.find(c => c.id === id);
      if (!entry) throw new Error(id);

      for (const pack of ["shonen", "protagoniste", "zenkai"] as const) {
        expect(customTranscendanceInPack(entry, pack)).toBe(true);
      }

      for (const pack of ["duo", "antagoniste", "shojo", "sport"] as const) {
        expect(customTranscendanceInPack(entry, pack)).toBe(false);
      }

      expect(customTranscendanceInPack(entry, "seinen")).toBe(
        id.includes("kaneki") || id.includes("guts")
      );
    }
  });

  it("displays the three new Transcendances", () => {
    render(<PreviewHarness
      pack="shonen"
      customCards={[]}
      ownedCardIds={new Set()}
    />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    fireEvent.click(screen.getByRole("button", {
      name: /^Transcendance/i,
    }));

    for (const name of [
      "Okarun (Turbo Granny)",
      "Ken Kaneki · Kakuja",
      "Asta · Black Asta",
    ]) {
      const search = screen.getByLabelText(
        "Rechercher un personnage ou un anime"
      );

      fireEvent.change(search, {
        target: { value: name },
      });

      const card = screen.getByText(name).closest("article");

      expect(card).toBeTruthy();
      expect(card).toHaveTextContent("Transcendance");
      expect(card?.querySelector(".flip-front svg[data-transcend-frame]")).toBeTruthy();
    }
  });

  it("finds unowned Transcendances through search results", () => {
    const hidden: CustomTranscendanceCard = {
      id: "secret-exclusive", name: "Personnage secret", anime: "Série secrète",
      image_url: "/secret-portrait.png", pack_ids: ["shonen"], rarity: "Transcendance", series_number: "SECRET-001",
    };
    const { rerender } = render(<PreviewHarness customCards={[hidden]} ownedCardIds={new Set()} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const search = screen.getByLabelText("Rechercher un personnage ou un anime");
    fireEvent.change(search, { target: { value: "personnage secret" } });
    expect(screen.queryByText("??? · Carte Transcendance")).toBeNull();
    expect(screen.getByText("Personnage secret")).toBeTruthy();
    fireEvent.change(search, { target: { value: "serie secrete" } });
    expect(screen.queryByText("??? · Carte Transcendance")).toBeNull();
    rerender(<PreviewHarness customCards={[hidden]} ownedCardIds={new Set(["secret-exclusive"])} />);
    expect(screen.getByText("Personnage secret")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ajouter Personnage secret aux favoris" })).toBeTruthy();
  });

    it("counts exclusive Transcendances towards the pagination limit", () => {
    const catalog: Card[] = Array.from({ length: 24 }, (_, index) => ({
      id: `page-${index}`,
      name: `Carte ${index}`,
      title: "",
      rarity: "rare",
      description: "",
      sort_order: index,
      category: "shonen",
    }));

    const expectedTotal =
      catalog.length + CUSTOM_TRANSCENDANCE_CARDS.length;

    render(<PreviewHarness catalog={catalog} customCards={[]} ownedCardIds={new Set()} />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    const articles = () =>
      screen.getByRole("dialog").querySelectorAll("article");

    expect(articles()).toHaveLength(24);
    expect(Array.from(articles()).filter(article => article.querySelector("svg[data-transcend-frame]"))).toHaveLength(Math.min(24, CUSTOM_TRANSCENDANCE_CARDS.length));

    while (articles().length < expectedTotal) {
      const previousCount = articles().length;

      fireEvent.click(screen.getByRole("button", {
        name: "Afficher plus (+24)",
      }));

      expect(articles()).toHaveLength(
        Math.min(previousCount + 24, expectedTotal),
      );
    }

    expect(articles()).toHaveLength(expectedTotal);
    const frontFrames = screen.getByRole("dialog").querySelectorAll(
      ".flip-front svg[data-transcend-frame]"
    );
    const backFrames = screen.getByRole("dialog").querySelectorAll(
      ".flip-face:not(.flip-front) svg[data-transcend-frame]"
    );

    expect(frontFrames).toHaveLength(CUSTOM_TRANSCENDANCE_CARDS.length);
    expect(backFrames).toHaveLength(CUSTOM_TRANSCENDANCE_CARDS.length);

    expect(screen.queryByRole("button", {
      name: "Afficher plus (+24)",
    })).toBeNull();
  });

    it("preserves mythic and legendary animated effects in the preview", () => {
    render(<PreviewHarness customCards={[]} />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));
    showAllPreviewCards();

    const mythic = screen.getByText("Rival").closest("article");
    const legendary = screen.getByText("Autre").closest("article");

    expect(mythic).toBeTruthy();
    expect(legendary).toBeTruthy();

    expect(mythic).toHaveTextContent("Mythique");
    expect(legendary).toHaveTextContent("Légendaire");

    expect(mythic?.querySelector(".flame-aura")).toBeTruthy();
    expect(legendary?.querySelector(".holo-sheen")).toBeTruthy();

    expect(legendary?.querySelector(".flame-aura")).toBeNull();
  });

  it("displays unowned Transcendances with their identity and art, including in favorites", () => {
    const hidden: CustomTranscendanceCard = {
      id: "secret-exclusive", name: "Personnage secret", anime: "Série secrète",
      image_url: "/secret-portrait.png", pack_ids: ["shonen"], rarity: "Transcendance", series_number: "SECRET-001",
    };
    render(<PreviewHarness customCards={[hidden]} ownedCardIds={new Set(CUSTOM_TRANSCENDANCE_CARDS.map((card) => card.id))} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    const dialog = screen.getByRole("dialog");
    const article = screen.getByText("Personnage secret").closest("article")!;
    expect(article.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(article.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
    expect(article.querySelector("img")).toHaveAttribute("src", "/secret-portrait.png");
    expect(dialog).toHaveTextContent("Personnage secret");
    expect(screen.getByText("Héros")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Personnage secret aux favoris" }));
    fireEvent.click(screen.getByRole("button", { name: "★ Mes favoris (1)" }));
    expect(screen.getByText("Personnage secret")).toBeTruthy();
    expect(dialog).toHaveTextContent("Personnage secret");
  });

  it("preserves Transcendance visibility when ownership is unknown", () => {
    const exclusive: CustomTranscendanceCard = {
      id: "exclusive", name: "Carte acquise", anime: "Anime",
      image_url: "/acquise.png", pack_ids: ["shonen"], rarity: "Transcendance", series_number: "OWN-001",
    };
    const { rerender } = render(<PreviewHarness customCards={[exclusive]} ownedCardIds={new Set(["exclusive"])} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    expect(screen.getByRole("img", { name: "Carte acquise" })).toHaveAttribute("src", "/acquise.png");
    rerender(<PreviewHarness customCards={[exclusive]} ownedCardIds={null} />);
    expect(screen.getByText("Carte acquise")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Carte acquise" })).toHaveAttribute("src", "/acquise.png");
    expect(screen.getByRole("status")).toHaveTextContent("Vérification de ta collection");
  });

  it("ignores stale local rarity overrides in the preview", async () => {
    localStorage.setItem(
      "zenkai_admin_rarity_overrides",
      JSON.stringify({ common: "mythique" })
    );

    render(<PreviewHarness customCards={[]} />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    expect(screen.getByRole("button", {
      name: "★ Mes favoris (0)",
    })).toBeTruthy();

    const search = screen.getByLabelText(
      "Rechercher un personnage ou un anime"
    );

    fireEvent.change(search, {
      target: { value: "Héros" },
    });

    await waitFor(() => {
      expect(screen.getByText("Héros").closest("article"))
        .toHaveTextContent("Commune");
    });

    expect(screen.queryByRole("button", {
      name: "Éditer les raretés",
    })).toBeNull();

    expect(screen.queryByRole("button", {
      name: "Exporter ma config",
    })).toBeNull();

    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("prevents rarity editing and server writes from the preview", async () => {
    saveRarityOverride.mockClear();

    render(<PreviewHarness customCards={[]} />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));

    fireEvent.change(screen.getByLabelText(
      "Rechercher un personnage ou un anime"
    ), {
      target: { value: "Héros" },
    });

    await waitFor(() => {
      expect(screen.getByText("Héros").closest("article"))
        .toHaveTextContent("Commune");
    });

    expect(screen.queryByRole("button", {
      name: "Éditer les raretés",
    })).toBeNull();

    expect(screen.queryByRole("button", {
      name: "Exporter ma config",
    })).toBeNull();

    expect(screen.queryByLabelText("Rareté de Héros"))
      .toBeNull();

    expect(screen.queryByRole("combobox")).toBeNull();

    expect(saveRarityOverride).not.toHaveBeenCalled();
  });

  it("shows other categories and exclusive cards outside Shonen in the universal preview", () => {
    const sportExclusive: CustomTranscendanceCard = {
      id: "sport-exclusive", name: "Sport exclusif", anime: "Sport", image_url: "",
      pack_ids: ["sport"], rarity: "Transcendance", series_number: "SPORT-001",
    };
    render(<PreviewHarness customCards={[sportExclusive]} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    expect(screen.getByText("Autre")).toBeTruthy();
    expect(screen.getByText("Sport exclusif")).toBeTruthy();
    expect(screen.getByText(/règle universelle doit encore être activée/)).toBeTruthy();
  });

      it.each(["shonen", "protagoniste", "zenkai"] as const)("shows Gon Transcendance with animated effects in %s", (pack) => {
    render(<PreviewHarness pack={pack} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const name = "Gon Freecss · Serment Absolu";
    const article = screen.getByText(name).closest("article");

    expect(article).toHaveTextContent("Transcendance");
    expect(article?.querySelector(".zenkai-transcendance-card")).toBeTruthy();
    expect(article?.querySelector(".zenkai-transcendance-holo")).toBeNull();
    expect(article?.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
    expect(article?.querySelector(".premium-awakened-aura")).toBeTruthy();
    expect(article?.querySelector(".holo-interactive")).toBeTruthy();
    expect(article?.closest(".booster-preview-cards")).toBeTruthy();
    expect(article?.querySelectorAll(
      ".flip-front svg[data-transcend-frame]"
    )).toHaveLength(1);

    expect(article?.querySelectorAll(
      ".flip-face:not(.flip-front) svg[data-transcend-frame]"
    )).toHaveLength(1);

    expect(article?.querySelectorAll(
      ".flip-front svg[data-transcend-frame] [data-transcend-ring]"
    )).toHaveLength(4);

    expect(article?.querySelectorAll(
      ".flip-face:not(.flip-front) svg[data-transcend-frame] [data-transcend-ring]"
    )).toHaveLength(4);
    expect(article?.querySelector(".relic-seal")).toBeTruthy();
    expect(article?.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(article?.querySelector(".holo-prism")).toBeNull();
    expect(article?.querySelector(".tcg-collector-number")).toHaveTextContent("ZEN-008-TR");
    expect(screen.getByRole("img", { name })).toHaveAttribute("src", "/gon%20adulte.webp");
  });

    it.each(["shonen", "protagoniste", "zenkai"] as const)("shows Deku Transcendance in %s", (pack) => {
    render(<PreviewHarness pack={pack} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const name = "Izuku Midoriya · Vigilante";
    const article = screen.getByText(name).closest("article");
    expect(article).toHaveTextContent("Transcendance");
    expect(article?.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(article?.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
    expect(screen.getByRole("img", { name })).toHaveAttribute("src", "/deku%20vigilante.jpg");
  });

  it.each(["shonen", "protagoniste", "zenkai"] as const)("shows Bakugo Transcendance in %s", (pack) => {
    render(<PreviewHarness pack={pack} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const name = "Katsuki Bakugo · Dynamight";
    const article = screen.getByText(name).closest("article");
    expect(article).toHaveTextContent("Transcendance");
    expect(article?.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(article?.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
    expect(screen.getByRole("img", { name })).toHaveAttribute("src", "/katchan.jpg");
    expect(screen.getByRole("img", { name })).toHaveClass("object-cover");
    expect(screen.getByRole("img", { name })).toHaveStyle({ objectPosition: "center", transform: "scale(0.92)" });
  });

  it.each(["shonen", "antagoniste", "zenkai"] as const)("shows Shigaraki Transcendance in %s", (pack) => {
    render(<PreviewHarness pack={pack} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const name = "Shigaraki Transcendant";
    const article = screen.getByText(name).closest("article");
    expect(article).toHaveTextContent("Transcendance");
    expect(article?.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(article?.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
    expect(screen.getByRole("img", { name })).toHaveAttribute("src", "/shigaraki.jpg");
  });

  it.each(["shonen", "protagoniste", "zenkai"] as const)("shows the Demon Slayer cards in %s", (pack) => {
    render(<PreviewHarness pack={pack} catalog={[...cards, ...DEMON_SLAYER_MYTHIC_CARDS]} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    const names = ["Tanjiro Kamado", "Nezuko Kamado", "Zenitsu Agatsuma", "Inosuke Hashibira", "Kyojuro Rengoku", "Tengen Uzui", "Giyu Tomioka", "Shinobu Kocho", "Mitsuri Kanroji"];
    const legendary = ["Muichiro Tokito", "Obanai Iguro", "Sanemi Shinazugawa", "Gyomei Himejima"];
    fireEvent.click(screen.getByRole("button", { name: /Mythique.*%/ }));
    for (const name of names) {
      const article = screen.getByText(name).closest("article");
      expect(article).toHaveTextContent("Mythique");
      expect(article?.querySelector("svg[data-transcend-frame]")).toBeNull();
    }
    fireEvent.click(screen.getByRole("button", { name: /Légendaire.*%/ }));
    for (const name of legendary) {
      expect(screen.getByText(name).closest("article")).toHaveTextContent("Légendaire");
    }
    fireEvent.click(screen.getByRole("button", { name: /Transcendance.*%/ }));
    for (const name of [...names, ...legendary]) expect(screen.queryByText(name)).toBeNull();
  }, 20000);

  it("persists favorites and combines the pack and rarity filters", () => {
    const success = vi.spyOn(toast, "success");
    render(<PreviewHarness customCards={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Héros aux favoris" }));
    expect(success).toHaveBeenCalledWith("Ajouté à tes cartes favorites ★");
    expect(JSON.parse(localStorage.getItem("zenkai:favorite-cards")!)).toEqual(["common"]);
    expect(screen.getByRole("button", { name: "Retirer Héros des favoris" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "★ Mes favoris (1)" }));
    expect(screen.getByText("Héros")).toBeTruthy();
    expect(screen.queryByText("Rival")).toBeNull();
    expect(screen.queryByText("Carte Transcendance Exclusive à venir")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Mythique.*0,35/ }));
    expect(screen.getByText(/Aucune carte favorite/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Toutes" }));
    fireEvent.click(screen.getByRole("button", { name: "Retirer Héros des favoris" }));
    expect(JSON.parse(localStorage.getItem("zenkai:favorite-cards")!)).toEqual([]);
    expect(screen.getByRole("button", { name: "★ Mes favoris (0)" })).toBeTruthy();
    expect(screen.getByText("Contenu du pack Shonen Mix")).toBeTruthy();
  }, 20000);

  it("reports storage failures without showing a successful favorite", () => {
    const error = vi.spyOn(toast, "error");
    render(<PreviewHarness customCards={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("storage"); });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Héros aux favoris" }));
    expect(error).toHaveBeenCalledWith(expect.stringContaining("Impossible d'enregistrer"));
    expect(screen.getByRole("button", { name: "Ajouter Héros aux favoris" })).toHaveAttribute("aria-pressed", "false");
  });

  it("uses the actual card id for exclusive Transcendance favorites", () => {
    render(<PreviewHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Goku Ultra Instinct aux favoris" }));
    expect(JSON.parse(localStorage.getItem("zenkai:favorite-cards")!)).toEqual(["goku-ui-transcendance"]);
    fireEvent.click(screen.getByRole("button", { name: "★ Mes favoris (1)" }));
    expect(screen.getByText("Goku Ultra Instinct")).toBeTruthy();
  }, 20000);

    it("shows exclusive Transcendances and filters by rarity with rates", () => {
    render(<PreviewHarness customCards={[]} />);

    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));
    showAllPreviewCards();

    expect(screen.getByText("Contenu du pack Shonen Mix")).toBeTruthy();
    expect(screen.getByText("Goku Ultra Instinct")).toBeTruthy();

    expect(screen.queryByText(
      "Carte Transcendance Exclusive à venir",
    )).toBeNull();

    expect(screen.getByRole("button", {
      name: /Légendaire.*1,6/,
    })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", {
      name: /Transcendance.*0,02/,
    }));
    showAllPreviewCards();

    expect(screen.getByText("Goku Ultra Instinct")).toBeTruthy();
    expect(screen.queryByText("Rival")).toBeNull();
    expect(screen.queryByText("Héros")).toBeNull();

    fireEvent.click(screen.getByRole("button", {
      name: /Mythique.*0,35/,
    }));

    expect(screen.getByText("Rival")).toBeTruthy();
    expect(screen.queryByText("Héros")).toBeNull();
    expect(screen.queryByText("Goku Ultra Instinct")).toBeNull();
  }, 20000);

  it("preserves distinct Transcendance forms of the same character", () => {
    const forms: CustomTranscendanceCard[] = [
      { id: "test-form-1", name: "Test (Forme Alpha)", anime: "Anime Test", image_url: "/alpha.png", pack_ids: ["shonen"], rarity: "Transcendance", series_number: "TEST-001-TR" },
      { id: "test-form-2", name: "Test (Forme Omega)", anime: "Anime Test", image_url: "/omega.png", pack_ids: ["shonen"], rarity: "Transcendance", series_number: "TEST-002-TR" },
    ];
    render(<PreviewHarness customCards={forms} ownedCardIds={new Set()} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();
    expect(screen.getByRole("img", { name: "Test (Forme Alpha)" })).toHaveAttribute("src", "/alpha.png");
    expect(screen.getByRole("img", { name: "Test (Forme Omega)" })).toHaveAttribute("src", "/omega.png");
  });

  it("uses the single configured Goku card for Shonen Mix by default", () => {
    render(<PreviewHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
    showAllPreviewCards();

    expect(screen.getByText("Goku Ultra Instinct")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Goku Ultra Instinct" })).toHaveAttribute("src", "/goku%20ui.png");
    expect(screen.queryByText("Carte Transcendance Exclusive à venir")).toBeNull();
  }, 20000);

  it("shows Mythique Goku Black and Transcendance Goku Black Rosé in both assigned packs", () => {
    for (const pack of ["shonen", "antagoniste"] as const) {
      const { unmount } = render(<PreviewHarness pack={pack} />);
      fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
      showAllPreviewCards();

      const mythicGokuBlack = screen.getByText("Goku Black").closest("article");
      expect(mythicGokuBlack).toHaveTextContent("Mythique · 0,35 %");
      expect(mythicGokuBlack?.querySelector(".flip-front")).toHaveClass("glow-mythique");
      expect(screen.getByText("Goku Black Rosé")).toBeTruthy();
      expect(screen.getByRole("img", { name: "Goku Black Rosé" })).toHaveAttribute(
        "src",
        "/blackj%20goku%20rose.jpg",
      );
      expect(screen.queryByText("Carte Transcendance Exclusive à venir")).toBeNull();
      unmount();
    }
  });

  it("shows Naruto Mode Baryon in Shonen Mix and Protagoniste previews", () => {
    for (const [pack, label] of [["shonen", "Shonen Mix"], ["protagoniste", "Protagoniste"]] as const) {
      const { unmount } = render(<PreviewHarness pack={pack} />);
      fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
      showAllPreviewCards();

      expect(screen.getByText(`Contenu du pack ${label}`)).toBeTruthy();
      expect(screen.getByText("Naruto Mode Baryon")).toBeTruthy();
      expect(screen.getByRole("img", { name: "Naruto Mode Baryon" })).toHaveAttribute("src", "/naruto%20bayron.jpg");
      unmount();
    }
  }, 20000);

  it("shows Borushiki in Shonen Mix and Protagoniste previews", () => {
    for (const [pack, label] of [["shonen", "Shonen Mix"], ["protagoniste", "Protagoniste"]] as const) {
      const { unmount } = render(<PreviewHarness pack={pack} />);
      fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
      showAllPreviewCards();

      expect(screen.getByText(`Contenu du pack ${label}`)).toBeTruthy();
      expect(screen.getByText("Borushiki")).toBeTruthy();
      expect(screen.getByRole("img", { name: "Borushiki" })).toHaveAttribute("src", "/borushiki.jpg");
      unmount();
    }
  }, 20000);

  it("shows Ichigo Bankai in Shonen Mix and Protagoniste previews", () => {
    for (const [pack, label] of [["shonen", "Shonen Mix"], ["protagoniste", "Protagoniste"]] as const) {
      const { unmount } = render(<PreviewHarness pack={pack} />);
      fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
      showAllPreviewCards();

      expect(screen.getByText(`Contenu du pack ${label}`)).toBeTruthy();
      expect(screen.getByText("Ichigo Kurosaki (Bankai)")).toBeTruthy();
      expect(screen.getByRole("img", { name: "Ichigo Kurosaki (Bankai)" })).toHaveAttribute(
        "src",
        "/ichigo%20bankai.webp",
      );
      unmount();
    }
  }, 20000);

  it("shows Ryomen Sukuna (Fuga) in Antagoniste and Shonen Mix previews", () => {
    for (const [pack, label] of [["antagoniste", "Antagoniste"], ["shonen", "Shonen Mix"]] as const) {
      const { unmount } = render(<PreviewHarness pack={pack} />);
      fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));
      showAllPreviewCards();

      expect(screen.getByText(`Contenu du pack ${label}`)).toBeTruthy();
      expect(screen.getByText("Ryomen Sukuna (Fuga)")).toBeTruthy();
      expect(screen.getByRole("img", { name: "Ryomen Sukuna (Fuga)" })).toHaveAttribute(
        "src",
        "/sukuna-fuga-hd.webp",
      );
      unmount();
    }
  });

  it("shows Monkey D. Luffy (Gear 5) in Shonen Mix and Protagoniste previews", () => {
    for (const [pack, label] of [["shonen", "Shonen Mix"], ["protagoniste", "Protagoniste"]] as const) {
      const { unmount } = render(<PreviewHarness pack={pack} />);
      fireEvent.click(screen.getByRole("button", { name: "Voir les cartes du pack" }));

      expect(screen.getByText(`Contenu du pack ${label}`)).toBeTruthy();
      expect(screen.getByText("Monkey D. Luffy (Gear 5)")).toBeTruthy();
      expect(screen.getByRole("img", { name: "Monkey D. Luffy (Gear 5)" })).toHaveAttribute(
        "src",
        "/luffy%20gear%205.jpg",
      );
      unmount();
    }
  });
});

describe("Disponibilite dynamique des Transcendances", () => {
  it.each(["shojo", "sport"] as const)(
    "masque les Transcendances absentes du pack %s",
    (pack) => {
      const classic: Card = {
        ...cards[0]!,
        category: pack,
      };

      render(<PreviewHarness
        pack={pack}
        catalog={[classic]}
        customCards={[]}
      />);

      fireEvent.click(screen.getByRole("button", {
        name: "Voir les cartes du pack",
      }));

      expect(screen.queryByText(
        "Carte Transcendance Exclusive à venir"
      )).toBeNull();

      expect(screen.queryByRole("button", {
        name: /^Transcendance/,
      })).toBeNull();

      expect(screen.getByText(classic.name)).toBeTruthy();
    }
  );

  it.each(["shojo", "sport"] as const)(
    "autorise une future Transcendance dans le pack %s",
    (pack) => {
      const future: CustomTranscendanceCard = {
        id: `future-tr-${pack}`,
        name: `Future exclusive ${pack}`,
        anime: "Anime test",
        image_url: "/future-exclusive.webp",
        pack_ids: [pack],
        rarity: "Transcendance",
        series_number: "FUTURE-001",
      };

      render(<PreviewHarness
        pack={pack}
        customCards={[future]}
      />);

      fireEvent.click(screen.getByRole("button", {
        name: "Voir les cartes du pack",
      }));

      fireEvent.click(screen.getByRole("button", {
        name: /^Transcendance/,
      }));

      expect(screen.getByText(future.name)).toBeTruthy();

      expect(screen.queryByText(
        "Carte Transcendance Exclusive à venir"
      )).toBeNull();
    }
  );
});

describe("Progression et possession des boosters", () => {
  function openPreview() {
    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));
  }

  function articleFor(name: string) {
    const article = screen.getByText(name).closest("article");
    expect(article).not.toBeNull();
    return article!;
  }

  it("affiche les cartes possedees en couleur", () => {
    render(<PreviewHarness ownedCardIds={new Set(["common"])} />);

    openPreview();
    showAllPreviewCards();

    const article = articleFor("Héros");

    expect(article).toHaveAttribute("data-ownership", "owned");
    expect(article).toHaveTextContent("Possédée");
    expect(article.querySelector(".grayscale")).toBeNull();
  });

  it("grise les cartes manquantes sans masquer leur identite", () => {
    render(<PreviewHarness ownedCardIds={new Set(["common"])} />);

    openPreview();
    showAllPreviewCards();

    const article = articleFor("Rival");

    expect(article).toHaveAttribute("data-ownership", "missing");
    expect(article).toHaveTextContent("Non obtenue");
    expect(article.querySelector(".grayscale")).not.toBeNull();
    expect(article.querySelector(".silhouette")).toBeNull();
    expect(article).toHaveTextContent("Rival");
    expect(article).toHaveTextContent("Mythique");
    expect(article.querySelector(".flame-aura")).not.toBeNull();
  });

  it.each([true, false])(
    "conserve les couleurs dans le zoom selon la possession : %s",
    owned => {
      render(
        <PreviewHarness
          ownedCardIds={new Set(owned ? ["common"] : [])}
        />
      );

      openPreview();
      showAllPreviewCards();

      fireEvent.click(screen.getByRole("button", {
        name: "Agrandir Héros",
      }));

      const zoom = screen.getByRole("dialog", {
        name: "Héros",
      });

      expect(
        !!zoom.querySelector("[data-preview-grayscale]")
      ).toBe(!owned);
    }
  );

  it("filtre les cartes possedees et manquantes", () => {
    render(<PreviewHarness ownedCardIds={new Set(["common"])} />);

    openPreview();

    fireEvent.click(screen.getByRole("button", {
      name: "Possédées",
    }));

    expect(screen.getByText("Héros")).toBeTruthy();

    expect(
      screen.getByRole("dialog").querySelectorAll("article")
    ).toHaveLength(1);

    expect(screen.queryByText("Rival")).toBeNull();

    fireEvent.click(screen.getByRole("button", {
      name: "Manquantes",
    }));

    showAllPreviewCards();

    expect(screen.queryByText("Héros")).toBeNull();
    expect(screen.getByText("Rival")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", {
      name: "Toutes les cartes",
    }));

    showAllPreviewCards();

    expect(screen.getByText("Héros")).toBeTruthy();
    expect(screen.getByText("Rival")).toBeTruthy();
  }, 20000);

  it("calcule la progression sur le pack entier", () => {
    render(<PreviewHarness ownedCardIds={new Set(["common"])} />);

    openPreview();

    const progress = screen.getByRole("progressbar");
    const initial = progress.getAttribute("aria-valuenow");

    showAllPreviewCards();

    const total = screen.getByRole("dialog")
      .querySelectorAll("article").length;

    expect(Number(initial)).toBe(
      Math.round((1 / total) * 1000) / 10
    );

    expect(screen.getByRole("region", {
      name: "Progression du pack",
    })).toHaveTextContent(
      `1 / ${total} cartes possédées`
    );

    fireEvent.click(screen.getByRole("button", {
      name: "Possédées",
    }));

    expect(progress.getAttribute("aria-valuenow")).toBe(initial);
  }, 20000);

  it("actualise les couleurs apres une acquisition", () => {
    const { rerender } = render(
      <PreviewHarness ownedCardIds={new Set()} />
    );

    openPreview();
    showAllPreviewCards();

    expect(articleFor("Héros")).toHaveAttribute(
      "data-ownership", "missing"
    );

    rerender(
      <PreviewHarness ownedCardIds={new Set(["common"])} />
    );

    expect(articleFor("Héros")).toHaveAttribute(
      "data-ownership", "owned"
    );

    expect(articleFor("Héros").querySelector(".grayscale"))
      .toBeNull();

    expect(Number(
      screen.getByRole("progressbar").getAttribute("aria-valuenow")
    )).toBeGreaterThan(0);
  });

  it("grise de nouveau une carte apres la perte du dernier exemplaire", () => {
    const { rerender } = render(
      <PreviewHarness ownedCardIds={new Set(["common"])} />
    );

    openPreview();
    showAllPreviewCards();

    expect(articleFor("Héros")).toHaveAttribute(
      "data-ownership", "owned"
    );

    rerender(
      <PreviewHarness ownedCardIds={new Set()} />
    );

    expect(articleFor("Héros")).toHaveAttribute(
      "data-ownership", "missing"
    );

    expect(screen.getByRole("progressbar"))
      .toHaveAttribute("aria-valuenow", "0");
  }, 20000);

  it("ne presente pas une fausse progression si la collection est inconnue", () => {
    render(<PreviewHarness ownedCardIds={null} />);

    openPreview();
    showAllPreviewCards();

    const article = articleFor("Héros");

    expect(article).toHaveAttribute(
      "data-ownership", "unknown"
    );

    expect(article.querySelector(".grayscale")).toBeNull();

    expect(screen.queryByRole("progressbar")).toBeNull();

    expect(screen.getByText(
      "Progression momentanément indisponible."
    )).toBeTruthy();

    for (const name of ["Possédées", "Manquantes"]) {
      expect(screen.getByRole("button", {
        name,
      })).toHaveProperty("disabled", true);
    }
  }, 20000);

  it("combine les filtres de possession et de recherche", async () => {
    render(<PreviewHarness ownedCardIds={new Set(["common"])} />);

    openPreview();

    fireEvent.click(screen.getByRole("button", {
      name: "Possédées",
    }));

    const search = screen.getByLabelText(
      "Rechercher un personnage ou un anime"
    );

    fireEvent.change(search, {
      target: { value: "Rival" },
    });

    await waitFor(() => {
      expect(
        screen.getByRole("dialog").querySelectorAll("article")
      ).toHaveLength(0);
    });

    fireEvent.click(screen.getByRole("button", {
      name: "Manquantes",
    }));

    await waitFor(() => {
      expect(screen.getByText("Rival")).toBeTruthy();
    });

    expect(screen.queryByText("Héros")).toBeNull();
  });
});

describe("Catalogue officiel Beta2", () => {
  function officialCard(
    id: string,
    name: string,
    packs: string[],
    rarity: Card["rarity"] = "commune",
    customTranscendance = false,
  ): Card {
    return {
      ...cards[0]!,
      id,
      name,
      rarity,
      beta2Draw: {
        packs,
        customTranscendance,
      },
    };
  }

  function OfficialHarness({
    catalog,
    owned = new Set<string>(),
    pack = "shonen",
    unavailable = false,
    ownershipError = false,
  }: {
    catalog: Card[];
    owned?: ReadonlySet<string> | null;
    pack?: PackId;
    unavailable?: boolean;
    ownershipError?: boolean;
  }) {
    const [open, setOpen] = useState(false);

    return (
      <BoosterPreviewDialog
        cards={catalog}
        pack={pack}
        packLabel={pack}
        open={open}
        onOpenChange={setOpen}
        officialCatalogue
        catalogueUnavailable={unavailable}
        ownedCardIds={owned}
        ownershipError={ownershipError}
      />
    );
  }

  function openPreview() {
    fireEvent.click(screen.getByRole("button", {
      name: "Voir les cartes du pack",
    }));
  }

  it.each([["shonen", 8], ["zenkai", 8], ["protagoniste", 6], ["antagoniste", 2], ["seinen", 0], ["shojo", 0], ["sport", 0], ["duo", 0]] as const)("shows the correct secret preview count in %s", (pack, count) => {
    render(<OfficialHarness pack={pack} catalog={[officialCard("test-common", "Test", [pack])]} />);
    openPreview();
    expect(screen.queryAllByRole("img", { name: "Carte secrète" })).toHaveLength(count);
    const filter = screen.queryByRole("button", { name: /^Secrète/ });
    if (count === 0) {
      expect(filter).toBeNull();
    } else {
      expect(filter).not.toBeNull();
      fireEvent.click(filter!);
      expect(filter).toHaveAttribute("aria-pressed", "true");
      const images = screen.getAllByRole("img", { name: "Carte secrète" });
      expect(images).toHaveLength(count);
      for (const image of images) {
        expect(image).toHaveAttribute("src", "/secrets/sukuna/frame-preview.png");
      }
      expect(screen.queryByText("Monkey D. Luffy")).toBeNull();
      expect(screen.queryByText("Ryomen Sukuna")).toBeNull();
      expect(screen.queryByText("Izuku Midoriya")).toBeNull();
      expect(screen.queryByText("Katsuki Bakugo")).toBeNull();
    }
  });

  it("shows one anonymous Duo Secrete only in the active official Duo pack", () => {
    const duo = officialCard("izuku-katsuki-duo-secret", "Izuku & Katsuki", [], "secrete");
    const classic = officialCard("classic", "Classique", ["duo", "shonen"]);
    const { rerender } = render(<OfficialHarness pack="duo" catalog={[classic]} />);
    openPreview();
    expect(screen.queryByRole("img", { name: "Carte Duo Secrète" })).toBeNull();
    rerender(<OfficialHarness pack="duo" catalog={[classic, duo]} />);
    expect(screen.getAllByRole("img", { name: "Carte Duo Secrète" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Duo Secrète/ })).toBeTruthy();
    expect(screen.queryByText("Izuku & Katsuki")).toBeNull();
    rerender(<OfficialHarness pack="shonen" catalog={[classic, duo]} />);
    expect(screen.queryByRole("img", { name: "Carte Duo Secrète" })).toBeNull();
    expect(screen.getAllByRole("img", { name: "Carte secrète" })).toHaveLength(8);
  });

  it("unlocks the original animated Duo Secrete only after confirmed ownership", () => {
    const duo = officialCard("izuku-katsuki-duo-secret", "Izuku & Katsuki", [], "secrete");
    const classic = officialCard("classic", "Classique", ["duo"]);
    const catalog = [classic, duo];
    const originalMatchMedia = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({
      ...originalMatchMedia(query), matches: false,
    }));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const { rerender, unmount } = render(<OfficialHarness pack="duo" catalog={catalog} owned={new Set()} />);
    try {
      openPreview();
      fireEvent.click(screen.getByRole("button", { name: /^Duo Secrète/ }));
      const preview = () => screen.getByRole("dialog").querySelector("[data-duo-secret-preview]")!;
      const expectHidden = () => {
        expect(preview()).toHaveAttribute("data-duo-secret-preview", "hidden");
        expect(preview()).toHaveTextContent("Duo Secrète");
        expect(preview()).toHaveTextContent("???");
        expect(screen.getByRole("img", { name: "Carte Duo Secrète" })).toHaveAttribute("src", "/secrets/izuku-katsuki-duo/frame-preview.png");
        expect(preview().querySelector("video")).toBeNull();
        expect(preview().querySelector("[data-duo-secret-card]")).toBeNull();
        expect(screen.queryByRole("button", { name: "Agrandir Izuku & Katsuki" })).toBeNull();
        expect(screen.queryByText("Izuku & Katsuki")).toBeNull();
      };
      expectHidden();
      const owned = new Set([duo.id]);
      rerender(<OfficialHarness pack="duo" catalog={catalog} owned={owned} />);
      expect(preview()).toHaveAttribute("data-duo-secret-preview", "owned");
      expect(screen.queryByRole("img", { name: "Carte Duo Secrète" })).toBeNull();
      expect(screen.getByRole("button", { name: "Agrandir Izuku & Katsuki" })).toBeTruthy();
      expect(preview().querySelector("[data-duo-secret-card] img")).toHaveAttribute("src", "/secrets/izuku-katsuki-duo/card-static.png?v=17");
      const video = preview().querySelector<HTMLVideoElement>("[data-duo-secret-card] video");
      expect(video).toHaveAttribute("src", "/secrets/izuku-katsuki-duo/card.mp4?v=17");
      expect(video?.loop).toBe(true);
      expect(video?.muted).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Possédées" }));
      expect(preview()).toHaveAttribute("data-duo-secret-preview", "owned");
      fireEvent.click(screen.getByRole("button", { name: "Manquantes" }));
      expect(screen.getByRole("dialog").querySelector("[data-duo-secret-preview]")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Toutes les cartes" }));
      rerender(<OfficialHarness pack="duo" catalog={catalog} owned={null} />);
      expectHidden();
      rerender(<OfficialHarness pack="duo" catalog={catalog} owned={owned} ownershipError />);
      expectHidden();
      rerender(<OfficialHarness pack="duo" catalog={catalog} owned={new Set()} />);
      expectHidden();
    } finally {
      unmount();
      vi.restoreAllMocks();
    }
  });

  it("never reveals the hidden Duo through search and restores it for a confirmed owner on reopening", () => {
    const duo = officialCard("izuku-katsuki-duo-secret", "Izuku & Katsuki", [], "secrete");
    const catalog = [officialCard("classic", "Classique", ["duo"]), duo];
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const { rerender, unmount } = render(<OfficialHarness pack="duo" catalog={catalog} owned={new Set()} />);
    try {
      openPreview();
      fireEvent.change(screen.getByLabelText("Rechercher un personnage ou un anime"), { target: { value: "Izuku" } });
      expect(screen.queryByRole("button", { name: "Agrandir Izuku & Katsuki" })).toBeNull();
      expect(screen.getByRole("dialog").querySelector("[data-duo-secret-preview]")).toBeNull();
      rerender(<OfficialHarness pack="duo" catalog={catalog} owned={new Set([duo.id])} />);
      expect(screen.getByRole("button", { name: "Agrandir Izuku & Katsuki" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Fermer l'aperçu" }));
      openPreview();
      expect(screen.getByRole("button", { name: "Agrandir Izuku & Katsuki" })).toBeTruthy();
    } finally {
      unmount();
      vi.restoreAllMocks();
    }
  });

  function progress() {
    return screen.getByRole("progressbar");
  }

  it("utilise les packs officiels plutot que les categories locales", () => {
    const catalog = [
      officialCard("official-1", "Disponible", ["shonen"]),
      officialCard("official-2", "Autre booster", ["seinen"]),
      officialCard("official-3", "Carte retiree", []),
    ];

    render(
      <OfficialHarness
        catalog={catalog}
        owned={new Set(["official-1"])}
      />
    );

    openPreview();

    expect(screen.getByText("Disponible")).toBeTruthy();
    expect(screen.queryByText("Autre booster")).toBeNull();
    expect(screen.queryByText("Carte retiree")).toBeNull();

    expect(
      screen.getByRole("dialog").querySelectorAll("article")
    ).toHaveLength(1);

    expect(progress()).toHaveAttribute("aria-valuenow", "100");
  });

  it("compte les identifiants distincts meme si les noms sont identiques", () => {
    const catalog = [
      officialCard("form-1", "Meme personnage", ["shonen"]),
      officialCard("form-2", "Meme personnage", ["shonen"]),
    ];

    render(
      <OfficialHarness
        catalog={catalog}
        owned={new Set(["form-1"])}
      />
    );

    openPreview();

    expect(
      screen.getByRole("dialog").querySelectorAll("article")
    ).toHaveLength(2);

    expect(
      screen.getByRole("dialog").querySelectorAll(
        '[data-ownership="owned"]'
      )
    ).toHaveLength(1);

    expect(
      screen.getByRole("dialog").querySelectorAll(
        '[data-ownership="missing"]'
      )
    ).toHaveLength(1);

    expect(progress()).toHaveAttribute("aria-valuenow", "50");
  });

  it("compte les Duo avec les cartes classiques", () => {
    const catalog = [
      officialCard("classic", "Carte classique", ["duo"]),
      officialCard("duo-new", "Duo special", ["duo"], "duo"),
      officialCard(
        "tr-excluded",
        "Transcendance exclue",
        ["shonen"],
        "mythique",
        true,
      ),
    ];

    render(
      <OfficialHarness
        catalog={catalog}
        pack="duo"
        owned={new Set(["duo-new"])}
      />
    );

    openPreview();

    expect(screen.getByText("Duo special")).toBeTruthy();

    expect(
      screen.getByText("Duo special").closest("article")
    ).toHaveAttribute("data-ownership", "owned");

    expect(screen.queryByText("Transcendance exclue"))
      .toBeNull();

    expect(progress()).toHaveAttribute("aria-valuenow", "50");
  });

  it("integre automatiquement une nouvelle Transcendance officielle", () => {
    const future = {
      ...officialCard(
        "future-official-tr",
        "Nouvelle Transcendance",
        ["shojo"],
        "mythique",
        true,
      ),
      image_url: "/future-official.png",
      transcendance_series_number: "FUTURE-001-TR",
    };

    render(
      <OfficialHarness
        catalog={[future]}
        pack="shojo"
        owned={new Set([future.id])}
      />
    );

    openPreview();

    expect(
      screen.getByRole("img", {
        name: "Nouvelle Transcendance",
      })
    ).toHaveAttribute("src", "/future-official.png");

    expect(
      screen.getByText("Nouvelle Transcendance")
        .closest("article")
    ).toHaveAttribute("data-ownership", "owned");

    expect(progress()).toHaveAttribute("aria-valuenow", "100");
  });

  it("actualise le total apres ajout ou retrait officiel", () => {
    const first = officialCard(
      "first", "Premiere carte", ["shonen"]
    );

    const second = officialCard(
      "second", "Deuxieme carte", ["shonen"]
    );

    const owned = new Set(["first"]);

    const { rerender } = render(
      <OfficialHarness catalog={[first]} owned={owned} />
    );

    openPreview();

    expect(progress()).toHaveAttribute("aria-valuenow", "100");

    rerender(
      <OfficialHarness
        catalog={[first, second]}
        owned={owned}
      />
    );

    expect(progress()).toHaveAttribute("aria-valuenow", "50");

    rerender(
      <OfficialHarness
        catalog={[
          first,
          { ...second, beta2Draw: {
            packs: [],
            customTranscendance: false,
          }},
        ]}
        owned={owned}
      />
    );

    expect(progress()).toHaveAttribute("aria-valuenow", "100");
    expect(screen.queryByText("Deuxieme carte")).toBeNull();
  });

  it("refuse un ancien catalogue sans donnees officielles", () => {
    render(<OfficialHarness catalog={cards} />);

    openPreview();

    expect(screen.queryByRole("progressbar")).toBeNull();

    expect(
      screen.getByText(
        /Catalogue officiel indisponible/
      )
    ).toBeTruthy();

    expect(
      screen.getByRole("button", { name: "Manquantes" })
    ).toBeDisabled();
  });

  it("ne calcule pas de progression si le catalogue est indisponible", () => {
    render(
      <OfficialHarness
        catalog={[
          officialCard("valid", "Carte valide", ["shonen"]),
        ]}
        owned={new Set(["valid"])}
        unavailable
      />
    );

    openPreview();

    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByText("Carte valide")).toBeNull();
  });

  it("ne peut pas afficher 100 pour cent si une carte manque", () => {
    const catalog = Array.from(
      { length: 2001 },
      (_, i) => officialCard(
        `progress-${i}`,
        `Personnage ${i}`,
        ["shonen"],
      )
    );

    const owned = new Set(
      catalog.slice(0, -1).map(card => card.id)
    );

    const { rerender } = render(
      <OfficialHarness catalog={catalog} owned={owned} />
    );

    openPreview();

    expect(progress()).toHaveAttribute("aria-valuenow", "99.9");

    rerender(
      <OfficialHarness
        catalog={catalog}
        owned={new Set(catalog.map(card => card.id))}
      />
    );

    expect(progress()).toHaveAttribute("aria-valuenow", "100");
  });
});
