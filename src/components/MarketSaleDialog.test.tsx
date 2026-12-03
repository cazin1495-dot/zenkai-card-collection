import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import type { Card, CatalogRarity } from "@/lib/cards";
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
