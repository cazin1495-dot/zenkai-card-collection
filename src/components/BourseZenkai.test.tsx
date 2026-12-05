import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { BourseZenkai } from "./BourseZenkai";
import { CUSTOM_TRANSCENDANCE_CARDS } from "@/lib/transcendance-cards";
import type { Card } from "@/lib/cards";

const mocks = vi.hoisted(() => ({
  useMarketQuotes: vi.fn(),
  getBourseClient: vi.fn(),
}));

vi.mock("@/lib/market-quotes", () => mocks);

vi.mock("@/lib/queries", () => ({
  cardsQuery: {
    queryKey: ["bourse-catalogue-test"],
    queryFn: async () => [],
  },
}));

const classic: Card = {
  id: "bourse-test-classic",
  name: "Personnage classique",
  title: "Anime test",
  description: "",
  sort_order: 1,
  rarity: "rare",
  image_url: "/classic-test.webp",
};

const exclusive = CUSTOM_TRANSCENDANCE_CARDS[0]!;

function quote(id: string, name: string, rarity: string) {
  return {
    card_id: id,
    form: "base",
    current_price: 100,
    previous_price: 100,
    unique_owners: 0,
    circulating_copies: 0,
    reference: {
      name,
      rarity,
      reference_price: 100,
    },
  };
}

function setup() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
    },
  });

  client.setQueryData(
    ["bourse-catalogue-test"],
    [classic]
  );

  mocks.useMarketQuotes.mockReturnValue({
    isSuccess: true,
    isPending: false,
    isError: false,
    data: [
      quote(classic.id, classic.name, "rare"),
      quote(exclusive.id, exclusive.name, "transcendance"),
      quote("missing-image", "Carte sans illustration", "rare"),
    ],
  });

  render(
    <QueryClientProvider client={client}>
      <BourseZenkai />
    </QueryClientProvider>
  );

  return client;
}

function row(name: string) {
  return screen.getByText(name).closest("button")!;
}

describe("Illustrations de la Bourse Zenkai", () => {
  it("uses the original catalogue illustration", () => {
    setup();

    const image = row(classic.name).querySelector("img");

    expect(image).toHaveAttribute("src", classic.image_url);
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
  });

  it("uses the original exclusive Transcendance illustration", () => {
    setup();

    expect(
      row(exclusive.name).querySelector("img")
    ).toHaveAttribute("src", exclusive.image_url);
  });

  it("provides a fallback when a card image is missing", () => {
    setup();

    const missing = row("Carte sans illustration");

    expect(missing.querySelector("img")).toBeNull();
    expect(within(missing).getByText("Sans image")).toBeTruthy();
    expect(missing).toHaveTextContent("100 Zen");
  });

  it("provides a fallback when an image fails to load", () => {
    setup();

    const listing = row(classic.name);
    const image = listing.querySelector("img")!;

    fireEvent.error(image);

    expect(listing.querySelector("img")).toBeNull();
    expect(within(listing).getByText("Sans image")).toBeTruthy();
    expect(listing).toHaveTextContent("100 Zen");
  });

  it("preserves rarity filtering with thumbnails", () => {
    setup();

    fireEvent.change(
      screen.getByLabelText("Filtrer par rareté"),
      { target: { value: "transcendance" } }
    );

    expect(screen.queryByText(classic.name)).toBeNull();

    expect(
      row(exclusive.name).querySelector("img")
    ).toHaveAttribute("src", exclusive.image_url);
  });
});
