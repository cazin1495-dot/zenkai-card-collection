import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";
import { addGuestCollectionCards, getGuestCollection } from "@/lib/guest-collection";
const mocks = vi.hoisted(() => ({ sale: vi.fn(), auction: vi.fn(), session: vi.fn(), error: vi.fn(), locked: new Set(["locked"]) }));
vi.mock("@/lib/market-locked-copies", () => ({ useMarketLockedCopies: () => ({ isSuccess: true, isError: false, data: mocks.locked }) }));
vi.mock("@/lib/market.beta2", () => ({ publishBeta2Sale: mocks.sale, publishBeta2Auction: mocks.auction }));
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ auth: { getSession: mocks.session } }) }));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: vi.fn() } }));
const card: Card = { id: "alpha", name: "Alpha", rarity: "commune", title: "", description: "", sort_order: 0 };
const close = vi.fn();
const published = vi.fn();
let client: QueryClient;
beforeEach(() => {
  vi.stubEnv("MODE", "beta2");
  vi.clearAllMocks();
  mocks.locked.clear();
  mocks.locked.add("locked");
  localStorage.clear();
  mocks.sale.mockReset().mockResolvedValue({});
  mocks.session.mockResolvedValue({ data: { session: { user: { id: "player" } } }, error: null });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  addGuestCollectionCards(["first", "second", "third", "locked"].map(userCardId => ({ userCardId, card })));
  addGuestCollectionCards([{ userCardId: "evolved", card, transcended: true }]);
});
afterEach(() => { cleanup(); client.clear(); vi.restoreAllMocks(); vi.unstubAllEnvs(); localStorage.clear(); });
async function mount(initialCopyId = "first", increase = true) {
  const { MarketSaleDialog } = await import("./MarketSaleDialog");
  render(<QueryClientProvider client={client}><MarketSaleDialog cards={[card]} copies={getGuestCollection()} initialCopyId={initialCopyId} onlineUserId="player" onClose={close} onPublished={vi.fn()} onOnlinePublished={published} /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText(/Prix de vente/), { target: { value: "500" } });
  if (increase) fireEvent.click(screen.getByRole("button", { name: /Augmenter la quantit/ }));
}
it("publishes two distinct available copies without mixing forms", async () => {
  await mount();
  fireEvent.click(screen.getByRole("button", { name: "Mettre en vente 2 exemplaires" }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(mocks.sale).toHaveBeenCalledTimes(2);
  const ids = mocks.sale.mock.calls.map(call => call[1]);
  expect(new Set(ids).size).toBe(2);
  expect(ids).not.toContain("locked");
  expect(ids).not.toContain("evolved");
  expect(mocks.sale.mock.calls.every(call => call[0] === "player" && call[2] === 500 && call[3] === 1440)).toBe(true);
  expect(published).toHaveBeenCalledOnce();
});
it("reports a partial publication when the second request fails", async () => {
  mocks.sale.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("offline"));
  await mount();
  fireEvent.click(screen.getByRole("button", { name: "Mettre en vente 2 exemplaires" }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(mocks.sale).toHaveBeenCalledTimes(2);
  expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("1/2"));
  expect(published).not.toHaveBeenCalled();
});
it("requires confirmation before listing every available copy", async () => {
  await mount();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: /Augmenter la quantit/ }));
  expect(screen.getByRole("button", { name: /Augmenter la quantit/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Mettre en vente 3 exemplaires" }));
  expect(confirm).toHaveBeenCalledOnce();
  expect(mocks.sale).not.toHaveBeenCalled();
});

it("replaces a locked initial copy with available copies of the same form", async () => {
  await mount("locked");
  fireEvent.click(screen.getByRole("button", { name: "Mettre en vente 2 exemplaires" }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(mocks.sale).toHaveBeenCalledTimes(2);
  const ids = mocks.sale.mock.calls.map(call => call[1]);
  expect(new Set(ids).size).toBe(2);
  expect(ids.every(id => ["first", "second", "third"].includes(id))).toBe(true);
});
it("blocks publication when all copies of the requested form are locked", async () => {
  for (const id of ["first", "second", "third"]) mocks.locked.add(id);
  await mount("locked", false);
  expect(screen.getByText(/Aucun exemplaire disponible/)).toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Mettre en vente" });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(mocks.sale).not.toHaveBeenCalled();
});
