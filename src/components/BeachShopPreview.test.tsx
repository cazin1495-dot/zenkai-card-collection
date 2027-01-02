import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BeachShopPreview } from "./BeachShopPreview";
import { Beta2Shop } from "./Beta2Shop";
import { ChristmasShopPage } from "../routes/-christmas-shop";
import { BEACH_OFFERS } from "@/lib/beach-cards";
import type { ShopOrder } from "@/lib/shop.beta2";

const mocks = vi.hoisted(() => ({
  pending: vi.fn(), buy: vi.fn(), readEvent: vi.fn(), readBeach: vi.fn(),
}));
vi.mock("./BeachShopMusic", () => ({ BeachShopMusic: () => <button type="button">Musique Plage</button> }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: { user: { id: "beach-test-user" } } }) }));
vi.mock("@/lib/game", () => ({ gameQuery: (id: string) => ({ queryKey: ["game", id], queryFn: async () => ({ coins: 12345 }) }) }));
vi.mock("@/lib/shop.beta2", () => ({ pendingShopOrder: mocks.pending, buyShopOrder: mocks.buy, readEventShop: mocks.readEvent, readBeachShop: mocks.readBeach }));
vi.mock("@/components/AnimeCard", () => ({ AnimeCard: ({card}: {card:{name:string}}) => <div>{card.name}</div> }));
vi.mock("@/lib/advent.beta2", () => ({
  adventStateQuery: (id: string) => ({ queryKey: ["beta2-advent-2026", id], queryFn: async () => ({ active: false }) }),
  adventClosed: () => false, adventAvailableCount: () => 0,
}));
vi.mock("@/components/AdventCalendar", () => ({ AdventCalendar: () => <div>Calendrier historique</div> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending.mockReset().mockReturnValue(null);
  mocks.buy.mockReset().mockResolvedValue({});
  mocks.readBeach.mockReset().mockResolvedValue(beachState(false));
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => { cleanup(); client.clear(); });
const renderShop = () => render(<QueryClientProvider client={client}><Beta2Shop /></QueryClientProvider>);

function beachState(open: boolean) {
  return { event:"plage-2027",enabled:open,open,coins:12345,offers:BEACH_OFFERS.map(({card,priceZen})=>({
    card_id:card.id,name:card.name,rarity:"mythique",price_zen:priceZen,on_sale:true,available:open,owned:false,already_purchased:false,affordable:true
  })) };
}
describe("Boutique Plage — vitrine et achats", () => {
  it("announces the new collection without selling a fictional card", () => {
    render(<BeachShopPreview />);
    expect(screen.getByRole("heading", { name: "ÉDITION PLAGE" })).toBeVisible();
    expect(screen.getByText("Arrivée le 2 janvier 2027")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Personnages Plage" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Acheter/i })).toBeNull();
  });
  it("removes the Christmas offers and their polling in beta2", async () => {
    renderShop();
    expect(await screen.findByText(/12\s345 Zen/)).toBeVisible();
    expect(screen.getByRole("heading", { name: "ÉDITION PLAGE" })).toBeVisible();
    expect(screen.queryByText(/Cartes exclusives de Noël/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Acheter/i })).toBeNull();
    expect(mocks.readEvent).not.toHaveBeenCalled();
    expect(mocks.readBeach).toHaveBeenCalledWith("beach-test-user");
    expect(await screen.findAllByRole("button",{name:/Indisponible/})).toHaveLength(8);
    expect(mocks.buy).not.toHaveBeenCalled();
  });
  it("applies the full-page theme to the account header, balance, tabs and navigation", async () => {
    const { container } = renderShop();
    const shell = container.querySelector('[data-beach-theme="v2"]');
    expect(shell).not.toBeNull();
    expect(shell).toContainElement(screen.getByRole("heading", { name: "Boutique", level: 1 }));
    expect(shell).toContainElement(screen.getByRole("button", { name: "Musique Plage" }));
    expect(shell).toContainElement(await screen.findByText(/12\s345 Zen/));
    expect(shell).toContainElement(screen.getByRole("navigation", { name: "Rubriques de la boutique" }));
    expect(shell).toContainElement(screen.getByRole("link", { name: "Ma collection" }));
    expect(screen.getByRole("link", { name: "Retour aux boosters" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Boutique" })).toHaveAttribute("aria-pressed", "true");
  });
  it("keeps the original pending purchase replay including the same request ID", async () => {
    const order: ShopOrder = { kind: "christmas", cardId: "noel-001", total: 5000, requestId: "12345678-1234-4234-8234-123456789abc" };
    mocks.pending.mockReturnValue(order);
    mocks.buy.mockImplementation(async () => { mocks.pending.mockReturnValue(null); return {}; });
    renderShop();
    fireEvent.click(await screen.findByRole("button", { name: /Confirmer l'achat en attente/ }));
    await waitFor(() => expect(mocks.buy).toHaveBeenCalledTimes(1));
    expect(mocks.buy).toHaveBeenCalledWith("beach-test-user", order);
    await waitFor(() => expect(screen.queryByRole("button", { name: /Confirmer l'achat en attente/ })).toBeNull());
  });
  it("keeps the independent Advent tab", async () => {
    renderShop();
    fireEvent.click(screen.getByRole("button", { name: /Calendrier de l’Avent/ }));
    expect(screen.getByText("Calendrier historique")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Boutique" }));
    expect(screen.getByRole("heading", { name: "ÉDITION PLAGE" })).toBeVisible();
  });
  it("replaces the old guest purchase screen while keeping collection navigation", () => {
    const { container } = render(<ChristmasShopPage />);
    expect(container.querySelector('[data-beach-theme="v2"]')).toContainElement(screen.getByRole("heading", { name: "Boutique", level: 1 }));
    expect(screen.getByRole("heading", { name: "ÉDITION PLAGE" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ma collection" })).toHaveAttribute("href", "/collection");
    expect(screen.queryByRole("button", { name: /Acheter/i })).toBeNull();
  });
});

describe("Achats Plage", () => {
  it("confirme un achat avec le prix serveur et un identifiant unique", async () => {
    mocks.readBeach.mockResolvedValue(beachState(true));
    renderShop();
    fireEvent.click(await screen.findByRole("button",{name:"Acheter Portgas D. Ace"}));
    expect(mocks.buy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:/Confirmer l.achat$/}));
    await waitFor(()=>expect(mocks.buy).toHaveBeenCalledTimes(1));
    expect(mocks.buy).toHaveBeenCalledWith("beach-test-user",expect.objectContaining({kind:"beach",cardId:"plage-001",total:7500,requestId:expect.any(String)}));
  });
  it("interdit un achat quand le serveur est indisponible", async () => {
    mocks.readBeach.mockRejectedValue(new Error("RPC unavailable"));
    renderShop();
    expect(await screen.findByText(/Boutique indisponible/)).toBeVisible();
    for(const button of screen.getAllByRole("button",{name:/Indisponible/})) expect(button).toBeDisabled();
    expect(mocks.buy).not.toHaveBeenCalled();
  });
});

it("bloque les nouveaux achats quand une demande historique est en attente", async () => {
  mocks.readBeach.mockResolvedValue(beachState(true));
  mocks.pending.mockReturnValue({kind:"christmas",cardId:"noel-001",total:5000,requestId:"12345678-1234-4234-8234-123456789abc"});
  renderShop();
  const buttons = await screen.findAllByRole("button",{name:/^Acheter /});
  expect(buttons).toHaveLength(8);
  buttons.forEach(button=>expect(button).toBeDisabled());
});
