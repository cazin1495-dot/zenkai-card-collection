import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn() }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: { user: { id: "fav-user" } } }) }));
vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({ rpc: m.rpc, auth: { getSession: m.getSession } }),
}));

let serverFavorites: string[];
let client: QueryClient;
beforeEach(() => {
  vi.stubEnv("MODE", "beta2");
  serverFavorites = ["marker"];
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  m.getSession.mockReset().mockResolvedValue({ data: { session: { user: { id: "fav-user" } } }, error: null });
  m.rpc.mockReset().mockImplementation(async (name: string, args?: { _card_id: string; _favorite: boolean }) => {
    if (name === "list_card_favorites") return { data: [...serverFavorites], error: null };
    if (name === "set_card_favorite" && args) {
      serverFavorites = args._favorite ? [...serverFavorites, args._card_id] : serverFavorites.filter(id => id !== args._card_id);
      return { data: args._favorite, error: null };
    }
    throw new Error("RPC inattendue");
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("Favoris en ligne : actualisation de la Renaissance", () => {
  it("invalide les deux devis du compte après ajout et retrait confirmés", async () => {
    const { useFavoriteCards } = await import("./favorites");
    const spy = vi.spyOn(client, "invalidateQueries");
    const hook = renderHook(() => useFavoriteCards(), { wrapper });
    await waitFor(() => expect(m.rpc).toHaveBeenCalledWith("list_card_favorites"));
    await waitFor(() => expect(hook.result.current.favoriteCardIds).toEqual(["marker"]));
    for (const added of [true, false]) {
      spy.mockClear();
      await act(async () => { expect(await hook.result.current.toggleFavorite("goku")).toBe(added); });
      expect(m.rpc).toHaveBeenCalledWith("set_card_favorite", { _card_id: "goku", _favorite: added });
      expect(spy).toHaveBeenCalledWith({ queryKey: ["beta2-renaissance-quote-v4", "fav-user"] });
      expect(spy).toHaveBeenCalledWith({ queryKey: ["beta2-renaissance-quote-v5", "fav-user"] });
      expect(spy).toHaveBeenCalledTimes(3);
      const expected = added ? ["marker", "goku"] : ["marker"];
      expect(serverFavorites).toEqual(expected);
      expect(client.getQueryData(["beta2-favorites", "fav-user"])).toEqual(expected);
      await waitFor(() => expect(hook.result.current.favoriteCardIds).toEqual(expected));
    }
  });
  it("ne modifie ni les favoris ni les devis si le serveur refuse", async () => {
    const { useFavoriteCards } = await import("./favorites");
    const spy = vi.spyOn(client, "invalidateQueries");
    const hook = renderHook(() => useFavoriteCards(), { wrapper });
    await waitFor(() => expect(hook.result.current.favoriteCardIds).toEqual(["marker"]));
    m.rpc.mockResolvedValueOnce({ data: null, error: new Error("refus") });
    await act(async () => { await expect(hook.result.current.toggleFavorite("goku")).rejects.toThrow("refus"); });
    expect(spy).not.toHaveBeenCalled();
    expect(hook.result.current.favoriteCardIds).toEqual(["marker"]);
  });
});
