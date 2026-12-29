import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoostersPage } from "./-index-page";
import type { Card } from "@/lib/cards";
import type { GameState } from "@/lib/game";
import type { MangaIssue } from "@/lib/manga.beta2";
import { MANGA_METADATA } from "@/lib/manga-metadata";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  acknowledge: vi.fn(),
  pending: vi.fn(),
  error: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ session: { user: { id: "player" } }, ready: true, guest: false }),
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  useNavigate: () => vi.fn(),
  Link: ({children}: {children: React.ReactNode}) => <a>{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, from: mocks.from } }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/hooks/use-beta2-missions", () => ({
  useBeta2Missions: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/lib/game", () => ({
  gameQuery: () => ({ queryKey: ["game"], queryFn: async () => game }),
}));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards"], queryFn: async () => catalogue },
  profileQuery: () => ({ queryKey: ["profile"], queryFn: async () => game }),
  pityQuery: () => ({ queryKey: ["pity"], queryFn: async () => 0 }),
  collectionQuery: () => ({ queryKey: ["collection"], queryFn: async () => [] }),
}));
vi.mock("@/lib/opening.beta2", () => ({
  executeBeta2Opening: mocks.execute,
  acknowledgeBeta2Opening: mocks.acknowledge,
  readPendingBeta2Opening: mocks.pending,
}));
// The Ghost component has its own cinematic and manual-reveal tests.
vi.mock("@/components/GhostPackOpening", () => ({
  GhostPackOpening: ({ onDone }: {onDone: () => void}) => <button onClick={onDone}>Terminer Ghost Pack</button>,
}));

const catalogue: Card[] = [
  { id: "common", name: "Carte classique", rarity: "commune", title: "", description: "", sort_order: 0, category: "shonen" },
];
const game: GameState = {
  username: "test", coins: 10000, level: 350, xp: 2556925, bonus_boosters: 10,
  boosters_stored: 20, stock_updated_at: "2026-12-28T00:00:00Z", reward_packs: {}, cosmetics: {},
  mission_started_at: "2026-12-28T00:00:00Z", mission_opened: 0, mission_recycled: 0, mission_claims: [],
};
const manga: MangaIssue = { card: MANGA_METADATA[5]!, serial: 1, boosterIndex: 1, issueId: "manga-issue" };
const requestId = "opening-receipt";

function showPage() {
  const client = new QueryClient({defaultOptions:{ queries:{ retry:false } }});
  client.setQueryData(["cards"], catalogue);
  client.setQueryData(["game"], game);
  client.setQueryData(["profile"], game);
  client.setQueryData(["pity"], 0);
  return render(<QueryClientProvider client={client}><BoostersPage /></QueryClientProvider>);
}

describe("Beta2 Manga opening receipt and summary", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "beta2");
    vi.useFakeTimers();
    vi.clearAllMocks();
    localStorage.clear();
    mocks.pending.mockReturnValue(null);
    mocks.acknowledge.mockImplementation(() => mocks.pending.mockReturnValue(null));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([false, true])("confirms only after all cards (Ghost Pack=%s)", async ghost => {
    const count = ghost ? 10 : 1;
    const normal = Array.from({length: count * 5}, (_, i) => ({userCardId: `normal-${i}`, card: catalogue[0]!}));
    const ghostCards = ghost ? Array.from({length: 5}, (_, i) => ({userCardId: `ghost-${i}`, card: catalogue[0]!})) : [];
    mocks.execute.mockImplementation(async () => {
      mocks.pending.mockReturnValue({requestId, pack: "shonen", count, reward: null, mangaReady: true});
      return {requestId, pulled: [...normal, ...ghostCards], ghostCards, mangaCards: [manga]};
    });
    const {container, unmount} = showPage();
    try {
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      fireEvent.click(screen.getByRole("button", {name: `Ouvrir x${count}`}));
      await act(async () => { await vi.advanceTimersByTimeAsync(700); });
      expect(container.querySelector('[data-opening-beam="manga"]')).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      expect(screen.getByLabelText(`Carte 1 sur ${count * 5 + 1}`)).toBeVisible();
      expect(mocks.execute).toHaveBeenCalledOnce();
      expect(mocks.acknowledge).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", {name: "Full Skip"}));
      expect(screen.getByLabelText(`Carte ${count * 5 + 1} sur ${count * 5 + 1}`)).toBeVisible();
      expect(container.querySelector('[data-opening-phase="reveal"]')).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", {name: "Retourner la carte"}));
      expect(screen.getByRole("img", {name: manga.card.name})).toBeVisible();
      expect(mocks.acknowledge).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", {name: /Voir le récapitulatif/}));
      if (ghost) {
        expect(mocks.acknowledge).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", {name:"Terminer Ghost Pack"}));
      }
      expect(mocks.acknowledge).toHaveBeenCalledExactlyOnceWith("player", requestId);
      expect(container.querySelector('[data-opening-phase="summary"]')).toBeInTheDocument();
      expect(screen.getAllByRole("heading", {name:/Récapitulatif/})).toHaveLength(1);
      expect(screen.getByText("001 / 050")).toBeVisible();
      // Manga must occupy the first grid cell, before the ordinary sorted cards.
      const mangaButton = screen.getByRole("button", {name:"Agrandir Rudo Surebrec"});
      const mangaCell = mangaButton.closest(".animate-card-in");
      expect(mangaCell).not.toBeNull();
      expect(mangaCell?.parentElement?.firstElementChild).toBe(mangaCell);
      expect(mangaButton.firstElementChild).toHaveClass("aspect-[2.5/3.5]", "w-full");
      expect(within(mangaButton).getByRole("img", {name: manga.card.name})).toHaveClass("object-contain");
      expect(within(mangaCell as HTMLElement).getByText("NOUVEAU")).toBeVisible();
      expect(screen.getAllByText("NOUVEAU")).toHaveLength(1);
      const classicButtons = screen.getAllByRole("button", {name:"Agrandir Carte classique"});
      expect(classicButtons).toHaveLength(normal.length + ghostCards.length);
      expect(classicButtons[0]?.querySelector(".flip-scene")).toHaveClass("aspect-[2.5/3.5]", "w-full");

      fireEvent.click(mangaButton);
      const mangaDialog = screen.getByRole("dialog", {name: "Rudo Surebrec"});
      expect(within(mangaDialog).getByText("001 / 050")).toBeVisible();
      expect(within(mangaDialog).getByRole("img", {name: manga.card.name})).toHaveClass("object-contain");
      fireEvent.click(within(mangaDialog).getByRole("button", {name: "Close"}));
      expect(screen.queryByRole("dialog")).toBeNull();

      fireEvent.click(classicButtons[0]!);
      const classicDialog = screen.getByRole("dialog", {name: "Carte classique"});
      expect(within(classicDialog).getByText("Carte classique", {selector: "p"})).toBeVisible();
      fireEvent.click(within(classicDialog).getByRole("button", {name: "Close"}));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(mocks.execute).toHaveBeenCalledOnce();
      expect(mocks.acknowledge).toHaveBeenCalledExactlyOnceWith("player", requestId);
    } finally { unmount(); }
  });
});
