import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { WishlistCardList } from "./WishlistCardList";
import { RARITY_ORDER, type BaseRarity, type Card } from "@/lib/cards";

vi.mock("@/components/AnimeCard", () => ({
  displayRarity: (card: Card) => card.rarity,
  resolveCardIllustration: (card: Card) => card.image_url,
}));

function makeCard(
  id: string,
  name: string,
  rarity: BaseRarity,
  series = "Naruto"
): Card {
  return {
    id,
    name,
    rarity,
    series,
    title: "",
    description: "",
    image_url: `https://example.invalid/${id}.webp`,
    sort_order: 0,
  } as Card;
}

const naruto = makeCard(
  "test-naruto",
  "Naruto",
  "mythique"
);

const sasuke = makeCard(
  "test-sasuke",
  "Sasuke",
  "legendaire"
);

const sakura = makeCard(
  "test-sakura",
  "Sakura",
  "rare"
);

const goku = makeCard(
  "test-goku",
  "Goku",
  "epique",
  "Dragon Ball"
);

const duo = makeCard(
  "test-duo",
  "Naruto et Sasuke",
  "duo"
);

const transcendance = makeCard(
  "test-transcendance",
  "Naruto Baryon",
  "transcendance"
);

const catalog = [
  sakura,
  goku,
  sasuke,
  naruto,
  duo,
  transcendance,
];

afterEach(() => {
  cleanup();
});

describe("WishlistCardList", () => {
  it("affiche une liste vide", () => {
    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[]}
        mode="remove"
      />
    );

    expect(
      screen.getByText(
        "Aucune carte recherchée pour le moment."
      )
    ).toBeVisible();

    expect(
      screen.queryByText("Naruto")
    ).toBeNull();
  });

  it("affiche uniquement les cartes recherchees", () => {
    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[naruto.id, goku.id]}
        mode="remove"
        onChange={vi.fn()}
      />
    );

    expect(
      screen.getByRole("button", {
        name: "Retirer Naruto",
      })
    ).toBeVisible();

    expect(
      screen.getByRole("button", {
        name: "Retirer Goku",
      })
    ).toBeVisible();

    expect(
      screen.queryByText("Sasuke")
    ).toBeNull();
  });

  it("exclut les cartes deja recherchees du mode ajout", () => {
    const onChange = vi.fn();

    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[naruto.id]}
        mode="add"
        onChange={onChange}
      />
    );

    expect(
      screen.queryByRole("button", {
        name: "Ajouter Naruto",
      })
    ).toBeNull();

    expect(
      screen.getByRole("button", {
        name: "Ajouter Sasuke",
      })
    ).toBeVisible();
  });

  it("transmet le bon identifiant lors d'un ajout", () => {
    const onChange = vi.fn();

    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[]}
        mode="add"
        onChange={onChange}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Ajouter Sasuke",
      })
    );

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      sasuke.id,
      true
    );
  });

  it("transmet le bon identifiant lors d'un retrait", () => {
    const onChange = vi.fn();

    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[naruto.id]}
        mode="remove"
        onChange={onChange}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Retirer Naruto",
      })
    );

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      naruto.id,
      false
    );
  });

  it("interdit les modifications en consultation", () => {
    const onChange = vi.fn();

    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[naruto.id, duo.id]}
        mode="view"
        onChange={onChange}
      />
    );

    expect(
      screen.getByText("Naruto et Sasuke")
    ).toBeVisible();

    expect(
      screen.queryByRole("button", {
        name: /ajouter|retirer/i,
      })
    ).toBeNull();

    expect(onChange).not.toHaveBeenCalled();
  });

  it("bloque les modifications pendant un enregistrement", () => {
    const onChange = vi.fn();

    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[]}
        mode="add"
        busy
        onChange={onChange}
      />
    );

    const button = screen.getByRole("button", {
      name: "Ajouter Naruto",
    });

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(onChange).not.toHaveBeenCalled();
  });

  it("recherche par nom de personnage", () => {
    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[]}
        mode="add"
        onChange={vi.fn()}
      />
    );

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Rechercher une carte",
      }),
      { target: { value: "Goku" } }
    );

    expect(
      screen.getByRole("button", {
        name: "Ajouter Goku",
      })
    ).toBeVisible();

    expect(
      screen.queryByRole("button", {
        name: "Ajouter Sakura",
      })
    ).toBeNull();
  });

  it("recherche par nom d'anime", () => {
    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[]}
        mode="add"
        onChange={vi.fn()}
      />
    );

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Rechercher une carte",
      }),
      { target: { value: "Dragon Ball" } }
    );

    expect(
      screen.getByRole("button", {
        name: "Ajouter Goku",
      })
    ).toBeVisible();

    expect(
      screen.queryByRole("button", {
        name: "Ajouter Sasuke",
      })
    ).toBeNull();
  });

  it("hides secret cards from the wishlist", () => {
    render(<WishlistCardList catalog={[makeCard("sukuna-secret", "Sukuna", "secrete")]} cardIds={[]} mode="add" onChange={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Ajouter Sukuna" })).toBeNull();
    expect(screen.queryByRole("option", { name: /secr.te/i })).toBeNull();
  });

  it.each(RARITY_ORDER.filter(value => value !== "secrete"))(
    "filtre correctement la rarete %s",
    rarity => {
      const cards = RARITY_ORDER.map(value =>
        makeCard(
          `test-${value}`,
          `Personnage ${value}`,
          value
        )
      );

      render(
        <WishlistCardList
          catalog={cards}
          cardIds={[]}
          mode="add"
          onChange={vi.fn()}
        />
      );

      fireEvent.change(
        screen.getByRole("combobox", {
          name: "Filtrer par rareté",
        }),
        { target: { value: rarity } }
      );

      const buttons = screen.getAllByRole("button", {
        name: /^Ajouter /,
      });

      expect(buttons).toHaveLength(1);

      expect(buttons[0]).toHaveAccessibleName(
        `Ajouter Personnage ${rarity}`
      );
    }
  );

  it("classe les huit raretes dans l'ordre officiel", () => {
    const expected = [
      "transcendance",
      "duo",
      "mythique",
      "legendaire",
      "epique",
      "rare",
      "non_commune",
      "commune",
    ];

    const cards = [...RARITY_ORDER]
      .reverse()
      .map(value =>
        makeCard(
          `test-${value}`,
          `Personnage ${value}`,
          value
        )
      );

    const original = cards.map(card => card.id);

    render(
      <WishlistCardList
        catalog={cards}
        cardIds={[]}
        mode="add"
        onChange={vi.fn()}
      />
    );

    const names = screen.getAllByRole("button", {
      name: /^Ajouter /,
    }).map(button =>
      button.getAttribute("aria-label")
    );

    expect(names).toEqual(
      expected.map(
        rarity => `Ajouter Personnage ${rarity}`
      )
    );

    expect(cards.map(card => card.id))
      .toEqual(original);
  });

  it("ne presente pas deux fois le meme identifiant", () => {
    render(
      <WishlistCardList
        catalog={[naruto, naruto, sasuke]}
        cardIds={[]}
        mode="add"
        onChange={vi.fn()}
      />
    );

    expect(
      screen.getAllByRole("button", {
        name: "Ajouter Naruto",
      })
    ).toHaveLength(1);
  });

  it("signale les cartes absentes du catalogue", () => {
    render(
      <WishlistCardList
        catalog={catalog}
        cardIds={[naruto.id, "carte-inconnue"]}
        mode="view"
      />
    );

    expect(
      screen.getByRole("status")
    ).toHaveTextContent(
      /1 carte\(s\) recherchée\(s\) actuellement indisponible/
    );
  });

  it("affiche les cartes par pages de trente", () => {
    const cards = Array.from(
      { length: 65 },
      (_, index) =>
        makeCard(
          `test-page-${index}`,
          `Personnage ${String(index).padStart(3, "0")}`,
          "rare"
        )
    );

    render(
      <WishlistCardList
        catalog={cards}
        cardIds={[]}
        mode="add"
        onChange={vi.fn()}
      />
    );

    const count = () =>
      screen.getAllByRole("button", {
        name: /^Ajouter /,
      }).length;

    expect(count()).toBe(30);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Afficher plus de cartes",
      })
    );

    expect(count()).toBe(60);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Afficher plus de cartes",
      })
    );

    expect(count()).toBe(65);

    expect(
      screen.queryByRole("button", {
        name: "Afficher plus de cartes",
      })
    ).toBeNull();
  });

  it("reinitialise la pagination apres un changement de filtre", () => {
    const cards = Array.from(
      { length: 65 },
      (_, index) =>
        makeCard(
          `test-page-${index}`,
          `Personnage ${String(index).padStart(3, "0")}`,
          "rare"
        )
    );

    render(
      <WishlistCardList
        catalog={cards}
        cardIds={[]}
        mode="add"
        onChange={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Afficher plus de cartes",
      })
    );

    expect(
      screen.getAllByRole("button", {
        name: /^Ajouter /,
      })
    ).toHaveLength(60);

    fireEvent.change(
      screen.getByRole("combobox", {
        name: "Filtrer par rareté",
      }),
      { target: { value: "rare" } }
    );

    expect(
      screen.getAllByRole("button", {
        name: /^Ajouter /,
      })
    ).toHaveLength(30);
  });
});