import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { getCardMarketPrice, type Card } from "@/lib/cards";
import type { Quote } from "@/lib/market-quotes";
import {
  TradeCardPicker,
  tradeCopyAllowed,
  tradeCopyKind,
  tradeCompatibility,
  tradeCopyCounts,
  tradeReference,
  tradeSideTotal,
  tradeLastCards,
  type TradeCopy,
} from "./TradeCardPicker";

const catalog: Card[] = [
  {
    id: "test-eren",
    name: "Eren Yeager",
    series: "L'Attaque des Titans",
    rarity: "commune",
    title: "",
    description: "",
    sort_order: 0,
    image_url: "https://example.test/eren.jpg",
  },
  {
    id: "test-nana",
    name: "Nana Osaki",
    series: "NANA",
    rarity: "legendaire",
    title: "",
    description: "",
    sort_order: 0,
  },
  {
    id: "test-nanami",
    name: "Kento Nanami",
    series: "Jujutsu Kaisen",
    rarity: "rare",
    title: "",
    description: "",
    sort_order: 0,
  },
];

const byId = new Map(catalog.map(card => [card.id, card]));

const copies: TradeCopy[] = [
  { id: "eren-1", card_id: "test-eren" },
  { id: "eren-2", card_id: "test-eren" },
  { id: "eren-tr", card_id: "test-eren", transcended: true },
  { id: "nana-1", card_id: "test-nana" },
  { id: "nanami-1", card_id: "test-nanami" },
];

const references = new Map<string, number | null>([
  ["test-eren:base", 30],
  ["test-nana:base", 400],
  ["test-nanami:base", 60],
]);

function renderPicker() {
  const onToggle = vi.fn();

  render(
    <TradeCardPicker
      copies={copies}
      catalog={catalog}
      byId={byId}
      references={references}
      selected={["eren-1"]}
      onToggle={onToggle}
      ownCounts={new Map([["test-eren:base", 2]])}
      side="friend"
    />
  );

  return onToggle;
}

it("autorise les formes speciales mais refuse les cartes inconnues", () => {
  expect(tradeCopyAllowed(copies[0]!, catalog[0])).toBe(true);
  expect(tradeCopyAllowed(copies[2]!, catalog[0])).toBe(true);

  expect(tradeCopyAllowed({
    ...copies[0]!,
    custom_transcendence: true,
  }, catalog[0])).toBe(true);

  expect(tradeCopyAllowed({
    ...copies[0]!,
    customTranscendance: true,
  }, catalog[0])).toBe(true);

  expect(tradeCopyAllowed(copies[0]!)).toBe(false);
});

it("compte les doubles sans melanger les formes", () => {
  const counts = tradeCopyCounts(copies, byId);

  expect(counts.get("test-eren:base")).toBe(2);
  expect(counts.get("test-nana:base")).toBe(1);
  expect(counts.get("test-eren:awakened")).toBe(1);
});

it("utilise la cote officielle avant estimation locale", () => {
  const quote: Quote = {
    card_id: "test-eren",
    form: "base",
    current_price: 175,
    previous_price: 150,
    unique_owners: 10,
    circulating_copies: 12,
    calculated_at: "2026-01-01T00:00:00Z",
    reference: {
      name: "Eren Yeager",
      rarity: "commune",
      reference_price: 30,
    },
  };

  expect(tradeReference(
    catalog[0]!, catalog,
    new Map([["test-eren:base", quote]])
  )).toBe(175);

  expect(tradeReference(catalog[0]!, catalog))
    .toBe(getCardMarketPrice(catalog[0]!));
});

it("additionne les cartes et les Zen de chaque cote", () => {
  expect(tradeSideTotal(
    ["eren-1", "eren-2"], copies, references, "100", byId
  )).toBe(160);

  expect(tradeSideTotal(
    ["nana-1"], copies, references, "50", byId
  )).toBe(450);

  expect(tradeSideTotal([], copies, references, "200", byId)).toBe(200);
});

it("ne presente pas un total incomplet comme une valeur fiable", () => {
  expect(tradeSideTotal(
    ["inconnue"], copies, references, "0", byId
  )).toBeNull();

  expect(tradeSideTotal(
    ["eren-1"], copies, new Map(), "0", byId
  )).toBeNull();

  expect(tradeSideTotal([], copies, references, "-1", byId)).toBeNull();
  expect(tradeSideTotal([], copies, references, "1.5", byId)).toBeNull();
});

it("detecte le depart du dernier exemplaire", () => {
  expect(tradeLastCards(
    ["eren-1"], copies, byId
  )).toEqual([]);

  expect(tradeLastCards(
    ["eren-1", "eren-2"], copies, byId
  )).toEqual(["Eren Yeager"]);

  expect(tradeLastCards(
    ["nana-1"], copies, byId
  )).toEqual(["Nana Osaki"]);
});

it("affiche les valeurs, les doubles et les cartes deja possedees", () => {
  const onToggle = renderPicker();

  const eren = screen.getAllByRole("button", {
    name: /Eren Yeager/,
  });

  expect(eren).toHaveLength(2);
  expect(eren[0]).toHaveTextContent("1 double(s)");
  expect(eren[0]).toHaveTextContent("30 Zen");
  expect(eren[0]).toHaveTextContent("Déjà possédée : 2");
  expect(eren[0]).toHaveAttribute("aria-pressed", "true");
  expect(eren[0]?.querySelector("img")).toHaveAttribute(
    "src", "https://example.test/eren.jpg"
  );

  fireEvent.click(eren[1]!);
  expect(onToggle).toHaveBeenCalledWith("eren-2");

  expect(screen.getByRole("button", {
    name: /Nana Osaki/,
  })).toHaveTextContent("Nouvelle carte pour toi");

  fireEvent.click(screen.getByLabelText("Doubles uniquement"));

  expect(screen.queryByRole("button", {
    name: /Nana Osaki/,
  })).not.toBeInTheDocument();
});

it("reutilise les alias et la priorite des series exactes", () => {
  renderPicker();

  const search = screen.getByLabelText(
    "Rechercher dans collection amie"
  );

  for (const alias of ["SNK", "AOT", "Attack on Titan"]) {
    fireEvent.change(search, { target: { value: alias } });

    expect(screen.getAllByRole("button", {
      name: /Eren Yeager/,
    })).toHaveLength(2);

    expect(screen.queryByRole("button", {
      name: /Nana Osaki/,
    })).not.toBeInTheDocument();
  }

  fireEvent.change(search, { target: { value: "Nana" } });

  expect(screen.getByRole("button", {
    name: /Nana Osaki/,
  })).toBeInTheDocument();

  expect(screen.queryByRole("button", {
    name: /Kento Nanami/,
  })).not.toBeInTheDocument();
});

it("filtre les raretes et trie les valeurs", () => {
  renderPicker();

  const rarity = screen.getByLabelText("Rareté - collection amie");
  const sort = screen.getByLabelText("Tri - collection amie");
  const names = /Eren Yeager|Nana Osaki|Kento Nanami/;

  fireEvent.change(rarity, {
    target: { value: "legendaire" },
  });

  expect(screen.getAllByRole("button", {
    name: names,
  })).toHaveLength(1);

  fireEvent.change(rarity, { target: { value: "all" } });
  fireEvent.change(sort, { target: { value: "desc" } });

  expect(screen.getAllByRole("button", {
    name: names,
  })[0]).toHaveTextContent("Nana Osaki");

  fireEvent.change(sort, { target: { value: "asc" } });

  expect(screen.getAllByRole("button", {
    name: names,
  })[0]).toHaveTextContent("Eren Yeager");
});


it("filtre la collection amie par possession sans perdre la selection", () => {
  const onToggle = renderPicker();
  const ownership = screen.getByLabelText("Possession - collection amie");

  fireEvent.change(ownership, { target: { value: "missing" } });
  expect(screen.queryByRole("button", { name: /Eren Yeager/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Nana Osaki/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Kento Nanami/ })).toBeInTheDocument();

  fireEvent.click(screen.getByLabelText("Doubles uniquement"));
  expect(screen.queryByRole("button", { name: /Nana Osaki/ })).not.toBeInTheDocument();

  fireEvent.change(ownership, { target: { value: "owned" } });
  const eren = screen.getAllByRole("button", { name: /Eren Yeager/ });
  expect(eren).toHaveLength(2);
  expect(eren[0]).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("button", { name: /Nana Osaki/ })).not.toBeInTheDocument();
  expect(onToggle).not.toHaveBeenCalled();

  fireEvent.click(screen.getByLabelText("Doubles uniquement"));
  fireEvent.change(ownership, { target: { value: "all" } });
  expect(screen.getByRole("button", { name: /Nana Osaki/ })).toBeInTheDocument();
});

it('classe correctement les formes', () => {
  expect(tradeCopyKind(copies[0]!, catalog[0]!)).toBe('classic');
  expect(tradeCopyKind(copies[2]!, catalog[0]!)).toBe('transcendance');
  expect(tradeCopyKind(copies[0]!, { ...catalog[0]!, rarity: 'duo' })).toBe('duo');
});
it('autorise les echanges speciaux equivalents', () => {
  expect(tradeCompatibility(['transcendance'], ['transcendance'], 0, 0)).toBeNull();
  expect(tradeCompatibility(['duo'], ['duo'], 0, 0)).toBeNull();
});
it('refuse les categories incompatibles', () => {
  expect(tradeCompatibility(['transcendance'], ['duo'], 0, 0)).not.toBeNull();
  expect(tradeCompatibility(['duo'], ['classic'], 0, 0)).not.toBeNull();
  expect(tradeCompatibility(['classic'], ['transcendance'], 0, 0)).not.toBeNull();
});
it('refuse les quantites speciales differentes', () => {
  expect(tradeCompatibility(['duo', 'duo'], ['duo'], 0, 0)).not.toBeNull();
  expect(tradeCompatibility(['transcendance'], [], 0, 0)).not.toBeNull();
});
it('refuse les Zen et les melanges dans les echanges speciaux', () => {
  expect(tradeCompatibility(['duo'], ['duo'], 100, 0)).not.toBeNull();
  expect(tradeCompatibility(['transcendance'], ['transcendance'], 0, 100)).not.toBeNull();
  expect(tradeCompatibility(['duo', 'classic'], ['duo', 'classic'], 0, 0)).not.toBeNull();
  expect(tradeCompatibility(['classic'], [], 0, 100)).toBeNull();
});
it('detecte le dernier exemplaire transcende independamment des classiques', () => {
  expect(tradeLastCards(['eren-tr'], copies, byId)).toEqual(['Eren Yeager (Transcendance)']);
});
