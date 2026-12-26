import { addNotification } from "@/lib/notifications";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./SiteHeader";
import { addGuestCollectionCards, recycleGuestCollection, updateGuestState } from "@/lib/guest-collection";
import type { Card } from "@/lib/cards";
import { claimDailyLogin, recordQuestActivity, unlockSecret } from "@/lib/quests";
import { toast } from "sonner";

const renaissanceGate = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/lib/renaissance-preview", () => ({
  get renaissancePreviewEnabled() { return renaissanceGate.enabled; },
}));

const identity = vi.hoisted(() => ({
  session: null as { user: { id: string; user_metadata: { full_name: string; name: string }; email: string } } | null,
  username: vi.fn(),
  guest: true,
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ session: identity.session, guest: !identity.session && identity.guest, ready: true, leaveGuestMode: vi.fn() }),
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  useNavigate: () => vi.fn(),
  Link: ({ to, activeOptions: _activeOptions, activeProps: _activeProps, ...props }: React.ComponentPropsWithoutRef<"a"> & { to: string; activeOptions?: unknown; activeProps?: unknown }) => <a {...props} href={to} />,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: identity.username }) }) }) } }));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards"], queryFn: async () => [] },
  profileQuery: () => ({ queryKey: ["profile"], queryFn: async () => null }),
  collectionQuery: () => ({ queryKey: ["collection"], queryFn: async () => [] }),
}));
vi.mock("@/lib/game", () => ({
  gameQuery: () => ({ queryKey: ["game"], queryFn: async () => null }),
  recordDailyRecycle: vi.fn(),
}));

describe("Zenkai+ in the header", () => {
  beforeEach(() => {
    localStorage.clear();
    identity.session = null;
    identity.guest = true;
    renaissanceGate.enabled = false;
    identity.username.mockResolvedValue({ data: null, error: null });
  });

  it("affiche la cloche sans session ni mode invite", async () => {
    identity.guest = false;
    addNotification("guest", "systeme", "Notification privee");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    });
    const bell = screen.getByLabelText("Notifications");
    expect(bell).toBeVisible();
    fireEvent.click(bell);
    expect(screen.getByText("Aucune notification")).toBeVisible();
    expect(screen.queryByText("Notification privee")).toBeNull();
  });

  it("n'affiche jamais les noms Google ou le profil serveur comme pseudo", async () => {
    identity.session = { user: { id: "alice", user_metadata: { full_name: "Nom Google", name: "Prénom Google" }, email: "gmail@example.com" } };
    identity.username.mockResolvedValue({ data: { username: "Pseudo choisi" }, error: null });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    fireEvent.click(screen.getByLabelText("Espace joueur"));
    const panel = screen.getByLabelText("Profil joueur");
    expect(panel).toBeVisible();
    expect(await within(panel).findByText("Pseudo choisi")).toBeTruthy();
    expect(panel).not.toHaveTextContent("Nom Google");
    expect(panel).not.toHaveTextContent("Prénom Google");
    expect(panel).not.toHaveTextContent("gmail");
  });

  it("invite à choisir un pseudo lorsque le compte n'en a pas", async () => {
    identity.session = { user: { id: "alice", user_metadata: { full_name: "Nom Google", name: "Prénom Google" }, email: "gmail@example.com" } };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    fireEvent.click(screen.getByLabelText("Espace joueur"));
    const panel = screen.getByLabelText("Profil joueur");
    expect(panel).toBeVisible();
    expect(within(panel).getByText("Choisir un pseudo")).toBeTruthy();
    expect(panel).not.toHaveTextContent("Nom Google");
    expect(panel).not.toHaveTextContent("gmail");
  });

  it("garde la boutique accessible dans la navigation sans le badge Bientôt", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    const boutique = within(nav).getByText("Boutique").closest("a");
    const trigger = within(nav).getByText("Plus", { selector: "summary" });
    expect(boutique).not.toBeVisible();
    fireEvent.click(trigger);
    expect(trigger.closest("details")).toHaveAttribute("open");
    expect(boutique).toBeVisible();
    expect(boutique).toHaveAttribute("href", "/boutique");
    expect(within(boutique!).queryByText("Bientôt")).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(boutique).not.toBeVisible();
  });

  it("interdit l'activation de Zenkai+ pendant la beta", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <SiteHeader />
      </QueryClientProvider>
    );

    expect(screen.getByText("500 Zen (local)")).toBeTruthy();

    const nav = screen.getByRole("navigation", {
      name: "Navigation principale",
    });

    fireEvent.click(
      within(nav).getByText("Plus", { selector: "summary" })
    );

    fireEvent.click(
      within(nav).getByRole("button", { name: "Zenkai+" })
    );

    const dialog = await screen.findByRole("dialog");

    await within(dialog).findAllByText(/bêta/i);

    expect(
      within(dialog).queryByRole("button", {
        name: "Activer Zenkai+ (Mode Test)",
      })
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Close" })
    );

    expect(screen.getByText("500 Zen (local)")).toBeTruthy();
    expect(screen.queryByText("800 Zen (local)")).toBeNull();
  });

  it("refreshes the displayed local Zen after recycling", () => {
    const card: Card = { id: "c", name: "Carte", title: "", description: "", rarity: "commune", sort_order: 0 };
    addGuestCollectionCards([{ userCardId: "first", card }, { userCardId: "second", card }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    expect(screen.getByText("500 Zen (local)")).toBeTruthy();
    act(() => { recycleGuestCollection(["second"], [card]); });
    expect(screen.getByText("504 Zen (local)")).toBeTruthy();
  });

  it("shows mission counts on both navigations, local level and level-up toast", () => {
    const success = vi.spyOn(toast, "success").mockImplementation(() => "");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    const mobile = screen.getByRole("navigation", { name: "Navigation mobile" });
    const desktop = within(screen.getByRole("banner")).getByRole("link", { name: "Missions" });
    expect(desktop).toHaveAttribute("href", "/eveil");
    expect(desktop).toBeVisible();
    expect(within(mobile).getByText("Missions")).toBeTruthy();
    expect(desktop).toHaveAccessibleName("Missions");
    expect(within(mobile).getByLabelText("1 récompense disponible")).toHaveTextContent("1");
    act(() => recordQuestActivity(null, "boosters", 24));
    expect(within(mobile).getByLabelText("3 récompenses disponibles")).toHaveTextContent("3");
    expect(within(desktop).getByLabelText("3 récompenses disponibles")).toHaveTextContent("3");
    fireEvent.click(screen.getByLabelText("Espace joueur"));
    expect(screen.getAllByText(/Niveau 2/).length).toBeGreaterThan(0);
    for (const progress of screen.getAllByRole("progressbar", { name: "Progression XP locale" })) {
      expect(progress).toHaveAttribute("aria-valuenow", "600");
      expect(progress).toHaveAttribute("aria-valuemax", "625");
    }
    expect(success).toHaveBeenCalledWith("Niveau 2 atteint ! +100 Zen offerts ★");
    const bell = screen.getByLabelText("Notifications").closest("details")!;
    expect(within(bell).queryByLabelText("1 notification non lue")).toBeNull();
    fireEvent.click(screen.getByLabelText("Notifications"));
    expect(within(bell).getByText("Aucune notification")).toBeVisible();
    act(() => { claimDailyLogin(); });
    expect(within(mobile).getByLabelText("2 récompenses disponibles")).toHaveTextContent("2");
    unmount();
    success.mockRestore();
  });
  it("shows local mission notifications for signed-in accounts", () => {
    identity.session = {
      user: {
        id: "alice",
        user_metadata: { full_name: "Alice", name: "Alice" },
        email: "alice@example.com",
      },
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <SiteHeader />
      </QueryClientProvider>
    );

    const mobile = screen.getByRole("navigation", {
      name: "Navigation mobile",
    });
    const desktop = within(screen.getByRole("banner")).getByRole("link", { name: "Missions" });
    expect(desktop).toHaveAttribute("href", "/eveil");
    expect(desktop).toBeVisible();

    expect(within(mobile).getByLabelText("1 récompense disponible")).toBeTruthy();

    act(() => recordQuestActivity(null, "boosters", 10));

    expect(within(mobile).getByLabelText("3 récompenses disponibles")).toBeTruthy();
    expect(within(desktop).getByLabelText("3 récompenses disponibles")).toBeTruthy();

    act(() => { claimDailyLogin(); });

    expect(within(mobile).getByLabelText("2 récompenses disponibles")).toBeTruthy();
    expect(within(desktop).getByLabelText("2 récompenses disponibles")).toBeTruthy();
  });


  it("exclut les secrets du compteur, même pour les anciens cadeaux non réclamés", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    act(() => updateGuestState((state) => ({ state: { ...state, secrets: { unlocked: ["night"], claimed: [], recycled: 0 } }, result: undefined })));
    const mobile = screen.getByRole("navigation", { name: "Navigation mobile" });
    expect(within(mobile).getByLabelText("1 récompense disponible")).toHaveTextContent("1");
    act(() => unlockSecret("word"));
    expect(within(mobile).getByLabelText("1 récompense disponible")).toHaveTextContent("1");
  });

  it("ouvre le profil depuis le nouvel espace joueur", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    const trigger = screen.getByLabelText("Espace joueur");
    fireEvent.click(trigger);
    const menu = trigger.closest("details")!;
    expect(menu).toHaveAttribute("open");
    fireEvent.click(within(menu).getByRole("button", { name: "Profil" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Profil du joueur");
  });

  it("provides mobile navigation and opens the local profile", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    const nav = screen.getByRole("navigation", { name: "Navigation mobile" });
    const menu = screen.getByLabelText("Plus de navigation").closest("details")!;
    menu.open = true;
    for (const [label, href] of [["Boosters", "/"], ["Collection", "/collection"], ["Marché", "/market"], ["Missions", "/eveil"]] as const) {
      expect(within(nav).getByText(label).closest("a")).toHaveAttribute("href", href);
    }
    fireEvent.click(within(nav).getByRole("button", { name: "Profil" }));
    expect(menu).not.toHaveAttribute("open");
    expect(await screen.findByRole("dialog")).toHaveTextContent("Profil du joueur");
  });

  it("masque Renaissance lorsque la prévisualisation est désactivée", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    expect(container.querySelectorAll('a[href="/renaissance"]')).toHaveLength(0);
  });

  it("place Renaissance dans les menus prévus sans changer la barre mobile", () => {
    renaissanceGate.enabled = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<QueryClientProvider client={client}><SiteHeader /></QueryClientProvider>);
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    const links = nav.querySelectorAll<HTMLAnchorElement>('a[href="/renaissance"]');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveClass("2xl:inline-flex");
    const plus = within(nav).getByText("Plus", { selector: "summary" }).closest("details")!;
    expect(links[0]!.nextElementSibling).toBe(plus);
    expect(plus).toContainElement(links[1]!);
    const exchanges = nav.querySelector('a[href="/echanges"]')!;
    expect(exchanges.compareDocumentPosition(links[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const mobileMenu = screen.getByLabelText("Plus de navigation").closest("details")!;
    expect(mobileMenu.querySelector('a[href="/renaissance"]')).not.toBeNull();
    expect(screen.getByRole("navigation", { name: "Navigation mobile" }).querySelector('a[href="/renaissance"]')).toBeNull();
    expect(container.querySelectorAll('a[href="/renaissance"]')).toHaveLength(3);
  });
});
