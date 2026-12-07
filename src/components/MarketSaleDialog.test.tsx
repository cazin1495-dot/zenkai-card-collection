import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { getCardMarketPrice, type Card, type CatalogRarity } from "@/lib/cards";
import { addGuestCollectionCards, getGuestCollection } from "@/lib/guest-collection";
import { MarketSaleDialog } from "./MarketSaleDialog";

const cards: Card[] = (
  ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"] as CatalogRarity[]
).map((rarity) => ({
  id: rarity,
  name: rarity,
  rarity,
  title: "",
  description: "",
  sort_order: 0,
}));

beforeEach(() => localStorage.clear());

it("propose les prix par rareté effective et accepte la suppression du prix immédiat", () => {
  addGuestCollectionCards([
    ...cards.map((card) => ({ userCardId: card.id, card })),
    { userCardId: "transcendance", card: cards[0]!, transcended: true },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MarketSaleDialog
        cards={cards}
        copies={getGuestCollection()}
        initialKind="auction"
        onClose={vi.fn()}
        onPublished={vi.fn()}
      />
    </QueryClientProvider>,
  );
   for (const duration of ["1 h", "6 h", "12 h", "24 h", "48 h"]) {
    expect(screen.getByRole("button", {
      name: duration,
    })).toBeEnabled();
  }

  const start = screen.getByLabelText(/Mise de départ/);
  const buyout = screen.getByLabelText(/Achat immédiat/);

  for (const [id, price, immediate] of [
    ["commune", 50, 120],
    ["non_commune", 80, 200],
    ["rare", 120, 300],
    ["epique", 300, 750],
    ["legendaire", 700, 1600],
    ["mythique", 1500, 3500],
  ] as const) {
    fireEvent.click(screen.getByRole("button", {
      name: /▼/,
    }));

    expect(screen.getByRole("button", {
      name: /transcendance/i,
    })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", {
      name: new RegExp("^" + id + "\\s*·\\s*" + id + "$"),
    }));

    expect(start).toHaveValue(price);
    expect(buyout).toHaveValue(immediate);
  }

  fireEvent.change(buyout, { target: { value: "" } });
  expect(buyout).toHaveValue(null);

  fireEvent.click(screen.getByRole("button", {
    name: /▼/,
  }));

  fireEvent.click(screen.getByRole("button", {
    name: /commune.*transcendance/i,
  }));

  expect(start).toHaveValue(null);

  fireEvent.change(start, {
    target: { value: "5000" },
  });

  expect(screen.getByRole("button", {
    name: /^Mettre en vente$/,
  })).toBeDisabled();

  expect(screen.getByText(
    /Cette carte ne peut pas encore/
  )).toBeTruthy();
}, 15000);


const enhancedCards: Card[] = [
  {
    ...cards[0]!,
    id: "test-eren",
    name: "Eren Yeager",
    series: "L'Attaque des Titans",
    image_url: "https://example.test/eren.jpg",
  },
  {
    ...cards[4]!,
    id: "test-nana",
    name: "Nana Osaki",
    series: "NANA",
    image_url: "https://example.test/nana.jpg",
  },
  {
    ...cards[2]!,
    id: "test-nanami",
    name: "Kento Nanami",
    series: "Jujutsu Kaisen",
  },
];

function renderEnhancedPicker() {
  addGuestCollectionCards([
    ...enhancedCards.map(card => ({
      userCardId: card.id,
      card,
    })),
    {
      userCardId: "eren-double",
      card: enhancedCards[0]!,
    },
    {
      userCardId: "eren-transcendance",
      card: enhancedCards[0]!,
      transcended: true,
    },
  ]);

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <MarketSaleDialog
        cards={enhancedCards}
        copies={getGuestCollection()}
        onClose={vi.fn()}
        onPublished={vi.fn()}
      />
    </QueryClientProvider>,
  );

  fireEvent.click(screen.getByRole("button", {
    name: /Choisir un personnage/,
  }));
}

it("affiche les illustrations, les valeurs et les doubles par forme", () => {
  renderEnhancedPicker();

  const normal = screen.getAllByRole("button", {
    name: /Eren Yeager.*commune.*2 copies/,
  });

  expect(normal).toHaveLength(1);

  for (const button of normal) {
    expect(button).toHaveTextContent("×2");
    expect(button).toHaveTextContent("2 exemplaire(s)");
    expect(button).toHaveTextContent("1 double(s)");
    expect(button).toHaveTextContent(
      `${getCardMarketPrice(enhancedCards[0]!).toLocaleString("fr-FR")} Zen`
    );
    expect(button.querySelector("img")).toHaveAttribute(
      "src", "https://example.test/eren.jpg"
    );
  }

  const transcended = screen.getByRole("button", {
    name: /Eren Yeager.*transcendance/,
  });

  expect(transcended).toHaveTextContent("1 exemplaire(s)");
  expect(transcended).toHaveTextContent("0 double(s)");

  fireEvent.click(screen.getByLabelText("Doubles uniquement"));

  expect(screen.getAllByRole("button", {
    name: /Eren Yeager.*commune.*2 copies/,
  })).toHaveLength(1);

  expect(screen.queryByRole("button", {
    name: /Eren Yeager.*transcendance/,
  })).not.toBeInTheDocument();

  expect(screen.queryByRole("button", {
    name: /Nana Osaki/,
  })).not.toBeInTheDocument();
});

it("utilise les alias et donne la priorite aux series exactes", () => {
  renderEnhancedPicker();

  const search = screen.getByLabelText(
    "Rechercher une carte à vendre"
  );

  for (const alias of ["SNK", "AOT", "Attack on Titan"]) {
    fireEvent.change(search, {
      target: { value: alias },
    });

    expect(screen.getAllByRole("button", {
      name: /^Eren Yeager/,
    })).toHaveLength(2);

    expect(screen.queryByRole("button", {
      name: /^Nana Osaki/,
    })).not.toBeInTheDocument();
  }

  fireEvent.change(search, {
    target: { value: "Nana" },
  });

  expect(screen.getByRole("button", {
    name: /^Nana Osaki/,
  })).toBeInTheDocument();

  expect(screen.queryByRole("button", {
    name: /^Kento Nanami/,
  })).not.toBeInTheDocument();

  fireEvent.change(search, {
    target: { value: "Nanami" },
  });

  expect(screen.getByRole("button", {
    name: /^Kento Nanami/,
  })).toBeInTheDocument();

  fireEvent.change(search, {
    target: { value: "introuvable-xyz" },
  });

  expect(screen.getByText(
    "Aucune carte ne correspond aux filtres."
  )).toBeInTheDocument();
});

it("filtre les raretes et trie les valeurs sans les modifier", () => {
  renderEnhancedPicker();

  const rarity = screen.getByLabelText("Filtrer par rareté");
  const sort = screen.getByLabelText("Trier les cartes");

  fireEvent.change(rarity, {
    target: { value: "legendaire" },
  });

  expect(screen.getByRole("button", {
    name: /^Nana Osaki/,
  })).toHaveTextContent("400 Zen");

  expect(screen.queryByRole("button", {
    name: /^Eren Yeager/,
  })).not.toBeInTheDocument();

  fireEvent.change(rarity, {
    target: { value: "all" },
  });

  const names = /^(Eren Yeager|Nana Osaki|Kento Nanami)/;

  fireEvent.change(sort, {
    target: { value: "price-desc" },
  });

  const descending = screen.getAllByRole("button", {
    name: names,
  });

  expect(descending[0]).toHaveAccessibleName(
    /Eren Yeager.*transcendance/
  );

  expect(descending[1]).toHaveAccessibleName(
    /Nana Osaki.*legendaire/
  );

  expect(descending[0]).toHaveTextContent(
    /25\s*000 Zen/
  );

  fireEvent.change(sort, {
    target: { value: "price-asc" },
  });

  const ascending = screen.getAllByRole("button", {
    name: names,
  });

  expect(ascending[0]).toHaveAccessibleName(
    /Eren Yeager.*commune/
  );

  expect(ascending[ascending.length - 1]).toHaveAccessibleName(
    /Eren Yeager.*transcendance/
  );
});


it("prepare une vente groupee au prix unitaire sans modifier la collection", () => {
  renderEnhancedPicker();
  fireEvent.click(screen.getByRole("button", {
    name: /Eren Yeager.*commune.*2 copies/,
  }));
  expect(screen.getByText(/2 copies vendables/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Prix de vente/)).toHaveValue(
    getCardMarketPrice(enhancedCards[0]!)
  );
  expect(screen.getByRole("button", {
    name: /^Mettre en vente$/,
  })).toBeEnabled();
  expect(getGuestCollection()).toHaveLength(5);
});
