import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoostersPage, BoosterDropRates } from "./-index-page";
import type { Card } from "@/lib/cards";
import type { GameState } from "@/lib/game";
import type { MangaCatalogue, MangaIssue } from "@/lib/manga.beta2";
import { MANGA_METADATA } from "@/lib/manga-metadata";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  acknowledge: vi.fn(),
  pending: vi.fn(),
  error: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  readManga: vi.fn(),
}));

vi.mock("@/lib/manga-preview", () => ({ mangaPreviewEnabled: true }));
vi.mock("@/lib/manga.beta2", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/manga.beta2")>(),
  readMangaCatalogue: mocks.readManga,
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

vi.mock("@/components/MangaAwakeningMedia", () => ({
  MangaAwakeningCinema: ({onDone}: {onDone: () => void}) => <button onClick={onDone}>Fin cinématique Awakening</button>,
  MangaAwakeningTheme: ({recap}: {recap: boolean}) => <span data-testid="awakening-theme" data-recap={recap}>OST Awakening</span>,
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
const availableManga: MangaCatalogue = {
  enabled: true, rank: 1,
  cards: [{ card: manga.card, serial: null, issued: 0, packs: ["shonen", "protagoniste"] }],
};

function showPage() {
  const client = new QueryClient({defaultOptions:{ queries:{ retry:false } }});
  client.setQueryData(["cards"], catalogue);
  client.setQueryData(["game"], game);
  client.setQueryData(["profile"], game);
  client.setQueryData(["pity"], 0);
  return {...render(<QueryClientProvider client={client}><BoostersPage /></QueryClientProvider>), client};
}

describe("Manga drop rates", () => {
  const allPacks = ["shonen", "seinen", "shojo", "sport", "protagoniste", "antagoniste"] as const;
  const fullPool: MangaCatalogue = {...availableManga, cards: [{...availableManga.cards[0]!, packs: [...allPacks]}]};
  it.each([0, 1, 2, 3, 4, 5])("shows the rate per booster for rank %s in every eligible pack", rank => {
    const data = {...fullPool, rank};
    const {rerender} = render(<BoosterDropRates pack="shonen" official mangaData={data} />);
    for (const pack of [...allPacks, "zenkai"] as const) {
      rerender(<BoosterDropRates pack={pack} official mangaData={data} />);
      const row = screen.getByText("Manga").closest("li")!;
      const rate = rank / (pack === "zenkai" ? 50 : 100);
      expect(row).toHaveTextContent(`${String(rate).replace(".", ",")} %`);
      expect(row).toHaveClass("grid", "text-[10px]");
      expect(row.querySelector(".bg-violet-400")).toHaveStyle({width: `${rate}%`});
      expect(row.parentElement?.lastElementChild).toBe(row);
      expect(screen.getByRole("heading")).toHaveTextContent("Manga par booster");
    }
  });

  it("shows zero for owned, exhausted or disabled stock and hides unavailable or incompatible data", () => {
    const {rerender} = render(<BoosterDropRates pack="shonen" official mangaData={availableManga} />);
    expect(screen.getByText("Manga").closest("li")).toHaveTextContent("0,01 %");
    for (const data of [
      {...availableManga, enabled: false},
      {...availableManga, cards: [{...availableManga.cards[0]!, serial: 1, issued: 1}]},
      {...availableManga, cards: [{...availableManga.cards[0]!, issued: manga.card.supplyLimit}]},
    ]) {
      rerender(<BoosterDropRates pack="shonen" official mangaData={data} />);
      const row = screen.getByText("Manga").closest("li")!;
      expect(row).toHaveTextContent("0 %");
      expect(row.querySelector(".bg-violet-400")).not.toHaveClass("min-w-px");
    }
    rerender(<BoosterDropRates pack="duo" official mangaData={fullPool} />);
    expect(screen.queryByText("Manga")).toBeNull();
    rerender(<BoosterDropRates pack="seinen" official mangaData={availableManga} />);
    expect(screen.queryByText("Manga")).toBeNull();
    rerender(<BoosterDropRates pack="shonen" mangaData={availableManga} />);
    expect(screen.queryByText("Manga")).toBeNull();
    rerender(<BoosterDropRates pack="shonen" official />);
    expect(screen.queryByText("Manga")).toBeNull();
  });
});

describe("Beta2 Manga opening receipt and summary", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "beta2");
    vi.useFakeTimers();
    vi.clearAllMocks();
    localStorage.clear();
    mocks.readManga.mockResolvedValue(availableManga);
    mocks.pending.mockReturnValue(null);
    mocks.acknowledge.mockImplementation(() => mocks.pending.mockReturnValue(null));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("loads the real Manga catalogue before opening a preview and updates the rate with the selected pack", async () => {
    vi.useRealTimers();
    const page = showPage();
    try {
      const inspector = screen.getByRole("complementary", {name: "Détails du booster"});
      const mangaRow = () => within(inspector).getByText("Manga").closest("li")!;
      await waitFor(() => expect(mangaRow()).toHaveTextContent("0,01 %"));
      expect(mocks.readManga).toHaveBeenCalledWith("player");
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByRole("button", {name: "Boosters Zen"}));
      expect(mangaRow()).toHaveTextContent("0,02 %");
      fireEvent.click(screen.getByRole("button", {name: "Tous"}));
      fireEvent.click(screen.getByAltText("Booster Seinen"));
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", {name: "Close"}));
      expect(within(inspector).queryByText("Manga")).toBeNull();
      expect(mocks.execute).not.toHaveBeenCalled();
    } finally { page.unmount(); }
  });

  it("does not invent a rate when the Manga catalogue request fails", async () => {
    vi.useRealTimers();
    mocks.readManga.mockRejectedValue(new Error("Catalogue unavailable"));
    const page = showPage();
    try {
      await waitFor(() => expect(page.client.getQueryState(["beta2-manga", "player"])?.status).toBe("error"));
      expect(mocks.readManga).toHaveBeenCalledWith("player");
      expect(within(screen.getByRole("complementary", {name: "Détails du booster"})).queryByText("Manga")).toBeNull();
      expect(mocks.execute).not.toHaveBeenCalled();
    } finally { page.unmount(); }
  });

  it.each([false,true])("reveals Awakening guarantees last and confirms only once (Ghost=%s)", async ghost => {
    const count = ghost ? 10 : 1;
    const normal = Array.from({length: count*5-1},(_,i)=>({userCardId:`aw-${i}`,card:catalogue[0]!}));
    normal[1] = {userCardId:"aw-1",card:{...catalogue[0]!,id:"aw-myth",name:"Aw Myth",rarity:"mythique"}};
    const t1 = {...catalogue[0]!,id:"aw-tr1",name:"Aw TR1",rarity:"mythique" as const,transcendance_series_number:"TEST-001-TR"};
    const t2 = {...t1,id:"aw-tr2",name:"Aw TR2",transcendance_series_number:"TEST-002-TR"};
    const pulled = normal.map((p,i)=> i===2 ? {...p,card:t1,customTranscendance:true} : i===3 ? {...p,card:t2,customTranscendance:true} : p);
    const issue = {...manga,card:MANGA_METADATA.find(m=>m.supplyLimit===30)!,issueId:"guaranteed-manga"};
    const ghostCards = ghost ? Array.from({length:5},(_,i)=>({userCardId:`ghost-aw-${i}`,card:catalogue[0]!})) : [];
    mocks.execute.mockResolvedValue({requestId,pulled:[...pulled,...ghostCards],ghostCards,mangaCards:[issue],mangaAwakeningEvents:[{boosterIndex:1,classicCopyIds:["aw-1","aw-2","aw-3"],mangaIssueId:issue.issueId}]});
    const {container,unmount} = showPage();
    const total = ghost ? 55 : 5;
    try {
      await act(async()=>{await vi.advanceTimersByTimeAsync(0);});
      fireEvent.click(screen.getByRole("button",{name:"Boosters Zen"}));
      fireEvent.click(screen.getByRole("button",{name:`Acheter x${count}`}));
      await act(async()=>{await vi.advanceTimersByTimeAsync(0);});
      const theme = screen.getByTestId("awakening-theme");
      expect(container.querySelector('[data-opening-phase="awakening-cinema"]')).toBeInTheDocument();
      expect(mocks.acknowledge).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button",{name:"Fin cinématique Awakening"}));
      fireEvent.click(screen.getByRole("button",{name:"Full Skip"}));
      if (ghost) {
        expect(mocks.acknowledge).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button",{name:"Terminer Ghost Pack"}));
      }
      expect(screen.getByTestId("awakening-theme")).toBe(theme);
      expect(screen.getByLabelText(`Carte ${total-3} sur ${total}`)).toBeVisible();
      expect(screen.queryByRole("button",{name:"Full Skip"})).toBeNull();
      for (const name of ["Aw Myth","Aw TR1","Aw TR2"]) {
        fireEvent.click(screen.getByRole("button",{name:"Retourner la carte"}));
        await act(async()=>{await vi.advanceTimersByTimeAsync(3100);});
        expect(screen.getByRole("button",{name:new RegExp(name+",")})).toBeVisible();
        expect(mocks.acknowledge).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button",{name:/Carte suivante/}));
      }
      expect(screen.getByLabelText(`Carte ${total} sur ${total}`)).toBeVisible();
      fireEvent.click(screen.getByRole("button",{name:"Retourner la carte"}));
      expect(screen.getByRole("img",{name:issue.card.name})).toBeVisible();
      expect(mocks.acknowledge).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button",{name:/Voir le récapitulatif/}));
      expect(mocks.acknowledge).toHaveBeenCalledExactlyOnceWith("player",requestId);
      expect(screen.getByTestId("awakening-theme")).toBe(theme);
      expect(theme).toHaveAttribute("data-recap","true");
      const guaranteed = [...container.querySelectorAll("[data-awakening-guaranteed]")];
      expect(guaranteed.map(el=>el.getAttribute("data-awakening-guaranteed"))).toEqual(["manga","transcendance","transcendance","mythique"]);
      expect(guaranteed[0]?.parentElement?.children).toHaveLength(total);
      expect(guaranteed[0]?.parentElement?.firstElementChild).toBe(guaranteed[0]);
      fireEvent.click(screen.getByRole("button",{name:"Retour aux boosters"}));
      expect(screen.queryByTestId("awakening-theme")).toBeNull();
    } finally { unmount(); }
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
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      expect(container.querySelector('[data-opening-beam="manga"] .manga-opening-page')).toBeInTheDocument();
      expect(container.querySelector(".pack-rarity-beam")).toBeNull();
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      expect(container.querySelector(".manga-opening-page")).toBeNull();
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
