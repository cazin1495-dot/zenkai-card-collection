import { readNotifications } from "@/lib/notifications";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getGuestBalance } from "@/lib/guest-collection";
import { getQuestState, recordQuestActivity } from "@/lib/quests";
import { MissionsPage } from "./-eveil-page";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  username: vi.fn(),
  session: { user: { id: "alice" } } as { user: { id: string } } | null,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: mocks.session, guest: !mocks.session, ready: true }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.username }) }) }) } }));
vi.mock("@/components/MissionsPanel", () => ({ MissionsPanel: () => <div>Missions locales</div> }));
vi.mock("@/components/LocalLevel", () => ({ LocalLevel: () => null }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

function serverState() {
  return {
    username: "Alice",
    coins: 500,
    xp: 0,
    level: 1,
    bonus_boosters: 0,
    boosters_stored: 15,
    stock_updated_at: "2026-01-01T12:00:00Z",
    reward_packs: {},
    cosmetics: {},
    mission_started_at: "2026-01-01T12:00:00Z",
    mission_opened: 3,
    mission_recycled: 2,
    mission_claims: [] as string[],
  };
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MissionsPage />
    </QueryClientProvider>,
  );
}

describe("réclamation groupée des missions", () => {
   beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 1, 14, 30));
    localStorage.clear();
    mocks.rpc.mockReset();
    mocks.success.mockReset();
    mocks.error.mockReset();
    mocks.session = { user: { id: "alice" } };
    mocks.username.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("affiche le pseudo définitif plutôt que l'ancien nom du profil", async () => {
    mocks.username.mockResolvedValue({ data: { username: "Pseudo choisi" }, error: null });
    mocks.rpc.mockResolvedValue({ data: serverState(), error: null });
    mount();
    expect(await screen.findByText("Pseudo choisi")).toBeTruthy();
    expect(screen.queryByText("Alice")).toBeNull();
  });

    it("réclame uniquement les missions locales du joueur connecté", async () => {
    recordQuestActivity(null, "boosters", 3);
    const state = serverState();

    mocks.rpc.mockResolvedValue({
      data: state,
      error: null,
    });

    mount();

    const button = await screen.findByRole("button", {
      name: "Tout réclamer (1)",
    });

    fireEvent.click(button);

    await waitFor(() =>
      expect(mocks.success).toHaveBeenCalledWith("Missions réclamées : +100 Zen · +40 XP"),
    );
    expect(readNotifications("guest")).toEqual([]);
    expect(readNotifications("account:alice")).toEqual([]);

    expect(getGuestBalance()).toBe(600);
    expect(getQuestState(null).dailyClaimed).toEqual(["open3"]);
    expect(getQuestState("alice").dailyClaimed).toEqual([]);
    expect(state.mission_claims).toEqual([]);
    expect(mocks.rpc.mock.calls.some(
      ([name]) => name === "claim_mission"
    )).toBe(false);

    expect(await screen.findByRole("button", {
      name: "Tout réclamer (0)",
    })).toBeDisabled();
  });

    it("réclame les missions locales même si le serveur est indisponible", async () => {
    recordQuestActivity(null, "boosters", 3);

    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "connexion perdue" },
    });

    mount();

    fireEvent.click(await screen.findByRole("button", {
      name: "Tout réclamer (1)",
    }));

    await waitFor(() =>
      expect(mocks.success).toHaveBeenCalledWith("Missions réclamées : +100 Zen · +40 XP"),
    );
    expect(readNotifications("guest")).toEqual([]);
    expect(readNotifications("account:alice")).toEqual([]);

    expect(getGuestBalance()).toBe(600);
    expect(getQuestState(null).dailyClaimed).toEqual(["open3"]);
    expect(mocks.error).not.toHaveBeenCalled();

    expect(await screen.findByRole("button", {
      name: "Tout réclamer (0)",
    })).toBeDisabled();
  });

  it("réclame les missions locales sans appel serveur pour un invité", async () => {
    mocks.session = null;
    recordQuestActivity(null, "boosters", 10);
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Tout réclamer (2)" }));
    await waitFor(() =>
      expect(mocks.success).toHaveBeenCalledWith("Missions réclamées : +380 Zen · +130 XP"),
    );
    expect(readNotifications("account:alice")).toEqual([]);
    expect(readNotifications("guest")).toEqual([]);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "Tout réclamer (0)" })).toBeDisabled();
  });

    it("empêche de réclamer deux fois les mêmes missions", async () => {
    mocks.session = null;
    recordQuestActivity(null, "boosters", 3);

    mount();

    fireEvent.click(await screen.findByRole("button", {
      name: "Tout réclamer (1)",
    }));

    const button = await screen.findByRole("button", {
      name: "Tout réclamer (0)",
    });

    expect(button).toBeDisabled();
    expect(getGuestBalance()).toBe(600);

    fireEvent.click(button);

    expect(getGuestBalance()).toBe(600);
    expect(getQuestState(null).dailyClaimed).toEqual(["open3"]);
    expect(mocks.success).toHaveBeenCalledWith("Missions réclamées : +100 Zen · +40 XP");
    expect(readNotifications("guest")).toEqual([]);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
