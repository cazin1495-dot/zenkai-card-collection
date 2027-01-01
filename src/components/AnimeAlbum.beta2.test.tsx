import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/lib/cards";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn() }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: { user: { id: "player" } }, guest: false }) }));
vi.mock("@/hooks/use-quests", () => ({ useQuests: vi.fn() }));
vi.mock("@/components/CardZoom", () => ({ ZoomableCollectionCard: () => null }));
vi.mock("@/lib/game-notify", () => ({ notifyGameSuccess: vi.fn() }));
vi.mock("@/lib/quests", () => ({ claimAlbum: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// The production client exposes auth.getSession.
vi.mock("@/integrations/supabase/client.beta2", () => ({ getBeta2Client: () => ({ rpc: mocks.rpc, auth: { getSession: mocks.getSession } }) }));

const cards: Card[] = [{ id: "a", name: "Alpha", title: "", description: "", rarity: "rare", sort_order: 0, series: "Album A" }];
const copies = [{ card_id: "a", transcended: false }];
const row = (completed: boolean, claimed: boolean) => ({ series: "Album A", total_cards: 1, owned_cards: completed ? 1 : 0, completed, claimed });
let client: QueryClient;
async function mount() {
  const { AnimeAlbum } = await import("./AnimeAlbum");
  return render(<QueryClientProvider client={client}><AnimeAlbum cards={cards} copies={copies} userId="player" /></QueryClientProvider>);
}
const tile = () => screen.getByRole("button", { name: /Album A/ });
const available = () => screen.queryByText("R\u00e9compense disponible !");
const claimedLabel = () => screen.queryByText("R\u00e9compense r\u00e9clam\u00e9e");

describe("Beta2 album reward indicators", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "beta2");
    mocks.rpc.mockReset();
    mocks.getSession.mockReset();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });
  afterEach(() => { cleanup(); client.clear(); vi.unstubAllEnvs(); });
  it.each([[false, false], [true, false], [true, true], [false, true]])("completed=%s claimed=%s", async (completed, claimed) => {
    mocks.rpc.mockResolvedValue({ data: [row(completed, claimed)], error: null });
    await mount();
    await waitFor(() => expect(client.getQueryState(["beta2-albums", "player"])?.status).toBe("success"));
    expect(tile()).toHaveClass(completed && !claimed ? "border-green-400" : "border-amber-400/25");
    expect(Boolean(available())).toBe(completed && !claimed);
    expect(Boolean(claimedLabel())).toBe(claimed);
  });
  it.each([[true, false], [true, true], [false, true], [false, false]])('preserves reward state with a historical empty album: completed=%s claimed=%s', async (completed, claimed) => {
    mocks.rpc.mockResolvedValue({ data: [row(completed, claimed), { series: 'Boruto: Two Blue Vortex', total_cards: 0, owned_cards: 0, completed: false, claimed: true }], error: null });
    await mount();
    await waitFor(() => expect(client.getQueryState(['beta2-albums', 'player'])?.status).toBe('success'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: /Two Blue Vortex/ })).toBeNull();
    expect(Boolean(available())).toBe(completed && !claimed);
    expect(Boolean(claimedLabel())).toBe(claimed);
    expect(tile()).toHaveClass(completed && !claimed ? 'border-green-400' : 'border-amber-400/25');
    fireEvent.click(tile());
    const reward = screen.getByRole('button', { name: /Titre/ });
    expect(reward).toHaveProperty('disabled', !completed || claimed);
    expect(mocks.rpc).not.toHaveBeenCalledWith('claim_album', expect.anything());
  });
  it("does not show green while loading", async () => {
    mocks.rpc.mockImplementation(() => new Promise(() => {}));
    await mount();
    expect(tile()).not.toHaveClass("border-green-400");
    expect(available()).toBeNull();
  });
  it("does not show green for a missing server album", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    await mount();
    await waitFor(() => expect(client.getQueryState(["beta2-albums", "player"])?.status).toBe("success"));
    expect(tile()).not.toHaveClass("border-green-400");
    expect(available()).toBeNull();
  });
  it("does not show green when the server fails", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    await mount();
    await screen.findByRole("alert");
    expect(tile()).not.toHaveClass("border-green-400");
    expect(available()).toBeNull();
  });
  it("removes green after a successful claim and server refresh", async () => {
    let claimed = false;
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "player" } } }, error: null });
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "album_state") return { data: [row(true, claimed)], error: null };
      if (name === "claim_album") { claimed = true; return { data: {}, error: null }; }
      throw new Error("Unexpected RPC: " + name);
    });
    await mount();
    await waitFor(() => expect(available()).toBeTruthy());
    fireEvent.click(tile());
    fireEvent.click(screen.getByRole("button", { name: /R\u00e9clamer la r\u00e9compense/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /R\u00e9clam\u00e9e/ })).toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: /Retour/ }));
    expect(tile()).not.toHaveClass("border-green-400");
    expect(available()).toBeNull();
    expect(claimedLabel()).toBeTruthy();
    expect(mocks.rpc).toHaveBeenCalledWith("claim_album", { _series: "Album A" });
  });
  it("claims all server albums regardless of search and refreshes the count", async () => {
    let claimed = false;
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "player" } } }, error: null });
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "album_state") return { data: [row(true, claimed), {...row(true, claimed), series: "Album B"}], error: null };
      if (name === "claim_all_albums") { claimed = true; return { data: {claimed_count: 2, zen: 1000, xp: 2000}, error: null }; }
      throw new Error("Unexpected RPC: " + name);
    });
    await mount();
    const button = await screen.findByRole("button", {name: "Tout réclamer (2)"});
    fireEvent.change(screen.getByRole("searchbox"), {target: {value: "introuvable"}});
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("button", {name: "Tout réclamer (0)"})).toBeDisabled());
    expect(mocks.rpc.mock.calls.filter(call => call[0] === "claim_all_albums")).toHaveLength(1);
  });
  it("does not claim all with a mismatched session", async () => {
    mocks.rpc.mockResolvedValue({data: [row(true, false)], error: null});
    mocks.getSession.mockResolvedValue({data: {session: {user: {id: "other"}}}, error: null});
    await mount();
    fireEvent.click(await screen.findByRole("button", {name: "Tout réclamer (1)"}));
    await waitFor(() => expect(screen.getByRole("button", {name: "Tout réclamer (1)"})).toBeEnabled());
    expect(mocks.rpc.mock.calls.some(call => call[0] === "claim_all_albums")).toBe(false);
  });

});
