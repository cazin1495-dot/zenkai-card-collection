import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BetaGate } from "./BetaGate";
import { BETA_ACCESS_KEY, BETA_END, BETA_WIPE_KEY } from "@/lib/beta";
import { getGuestBalance, updateGuestState } from "@/lib/guest-collection";

const mocks = vi.hoisted(() => ({
  auth: { session: null as { user: { id: string } } | null, ready: true },
  signOut: vi.fn(),
  google: vi.fn(),
  development: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: mocks.signOut } },
}));
vi.mock("@/lib/auth", () => ({
  signInWithGoogle: mocks.google,
  isDevelopmentAccess: mocks.development,
}));

function showGate() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <BetaGate><p>Application</p></BetaGate>
    </QueryClientProvider>,
  );
}

describe("écran bêta", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse(BETA_END) - 60_000);
    mocks.auth.session = null;
    mocks.auth.ready = true;
    mocks.signOut.mockReset().mockResolvedValue({ error: null });
    mocks.google.mockReset().mockResolvedValue({ error: null });
    mocks.development.mockReset().mockReturnValue(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps Google available and grants the pack after a valid code", async () => {
    showGate();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Continuer avec Google" }));
    });
    expect(mocks.google).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByLabelText("Code d'accès bêta"), {
      target: { value: "invalid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Accéder à la bêta" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Code bêta invalide");

    fireEvent.change(screen.getByLabelText("Code d'accès bêta"), {
      target: { value: "zenkai7" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Accéder à la bêta" }));
    expect(screen.getByText("Application")).toBeTruthy();
    expect(getGuestBalance()).toBe(1000);
  });

  it("closes beta at the deadline without deleting local progress", async () => {
    localStorage.setItem(BETA_ACCESS_KEY, "granted");
    localStorage.setItem("zenkai_player_profile", "test");
    updateGuestState((state) => ({
      state: {
        ...state,
        zen: 850,
        xp: 125,
        rows: [{
          id: "copy-test",
          card_id: "card-test",
          obtained_at: "2026-01-01T00:00:00Z",
          transcended: false,
          awaken_attempted: false,
        }],
      },
      result: undefined,
    }));

    const savedProgress = localStorage.getItem("zenkai_guest_collection");
    expect(savedProgress).not.toBeNull();

    mocks.auth.session = { user: { id: "player" } };
    showGate();
    expect(screen.getByText("Application")).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(screen.queryByText("Application")).toBeNull();
    expect(localStorage.getItem("zenkai_player_profile")).toBe("test");
    expect(localStorage.getItem("zenkai_guest_collection")).toBe(savedProgress);
    expect(localStorage.getItem(BETA_WIPE_KEY)).toBeNull();
    expect(getGuestBalance()).toBe(850);
    expect(screen.getByText(/Ta progression de test est conservée/)).toBeTruthy();
  });

  it("rejects obsolete creator flags and the old logo shortcut", async () => {
    localStorage.setItem("zenkai_acces_createur", "1");
    localStorage.setItem("zenkai_creator_bypass", "1");

    showGate();
    expect(screen.queryByText("Application")).toBeNull();

    const logo = screen.getByText("ZENKAI", { exact: true });
    for (let i = 0; i < 5; i++) fireEvent.click(logo);

    expect(screen.queryByText("Application")).toBeNull();
    expect(screen.queryByRole("button", { name: "ZENKAI" })).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(screen.queryByText("Application")).toBeNull();
    expect(localStorage.getItem(BETA_WIPE_KEY)).toBeNull();
  });

  it("allows development access after expiry without crediting the welcome pack", async () => {
    mocks.development.mockReturnValue(true);
    vi.setSystemTime(Date.parse(BETA_END) + 10_000);

    showGate();
    await act(async () => {});

    expect(screen.getByText("Application")).toBeTruthy();
    expect(getGuestBalance()).toBe(500);
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(localStorage.getItem(BETA_WIPE_KEY)).toBeNull();
  });

  it("reports a sign-out failure and retries without deleting progress", async () => {
    vi.setSystemTime(Date.parse(BETA_END) + 10_000);
    localStorage.setItem("zenkai_player_profile", "test");
    mocks.auth.session = { user: { id: "player" } };
    mocks.signOut.mockResolvedValueOnce({
      error: new Error("session indisponible"),
    });

    showGate();
    await act(async () => {});

    expect(screen.getByRole("alert")).toHaveTextContent("session indisponible");
    expect(screen.queryByText(/Ta progression de test est conservée/)).toBeNull();
    expect(localStorage.getItem("zenkai_player_profile")).toBe("test");
    expect(localStorage.getItem(BETA_WIPE_KEY)).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    });

    expect(mocks.signOut).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/Ta progression de test est conservée/)).toBeTruthy();
    expect(screen.queryByText("Application")).toBeNull();
    expect(localStorage.getItem("zenkai_player_profile")).toBe("test");
    expect(localStorage.getItem(BETA_WIPE_KEY)).toBeNull();
  });
});