import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RenaissancePage } from "./-renaissance-page";

const state = vi.hoisted(() => ({
  session: { user: { id: "renaissance-test" } } as { user: { id: string } } | null,
  read: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: state.session }) }));
vi.mock("@/lib/game", () => ({
  gameQuery: (id: string) => ({ queryKey: ["game", id], queryFn: state.read }),
}));

const clients: QueryClient[] = [];
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}><RenaissancePage /></QueryClientProvider>);
}

beforeEach(() => {
  state.session = { user: { id: "renaissance-test" } };
  state.read.mockReset();
  state.read.mockResolvedValue({ level: 210 });
});

afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});

describe("Renaissance : aperçu sans transaction", () => {
  it("affiche le niveau réel et non un niveau fictif", async () => {
    mount();
    expect(await screen.findByText("210 / 350")).toBeVisible();
    expect(screen.getByRole("progressbar", { name: "Niveau vers la Renaissance" })).toHaveAttribute("aria-valuenow", "210");
    expect(screen.queryByText("Condition de niveau atteinte")).toBeNull();
    expect(screen.getByText("Rang personnel : système non activé")).toBeVisible();
  });

  it("ne permet aucune Renaissance même au niveau 350", async () => {
    state.read.mockResolvedValue({ level: 350 });
    mount();
    expect(await screen.findByText("Condition de niveau atteinte")).toBeVisible();
    for (const roman of ["I", "II", "III", "IV", "V"]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp("^Ascension " + roman + " —") }));
      const button = screen.getByRole("button", { name: "Accomplir ma Renaissance" });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(screen.getByText("Rang personnel : système non activé")).toBeVisible();
    }
  });

  it("ne fabrique aucune progression sans session", () => {
    state.session = null;
    mount();
    expect(screen.getByText("Non chargé")).toBeVisible();
    expect(screen.queryByRole("progressbar", { name: "Niveau vers la Renaissance" })).toBeNull();
    expect(state.read).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });

  it("ne fabrique aucune progression en cas d'erreur serveur", async () => {
    state.read.mockRejectedValue(new Error("Serveur indisponible"));
    mount();
    expect(await screen.findByText("Indisponible", { exact: true })).toBeVisible();
    expect(screen.queryByRole("progressbar", { name: "Niveau vers la Renaissance" })).toBeNull();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });

  it.each([
    ["I", [60,55,50,40,20,10], 2000, 50000, 10, "0,10", "0,20"],
    ["II", [70,65,60,50,30,20], 3000, 100000, 20, "0,20", "0,40"],
    ["III", [80,75,70,60,40,30], 4000, 150000, 30, "0,30", "0,60"],
    ["IV", [90,85,80,75,50,40], 5000, 250000, 40, "0,40", "0,80"],
    ["V", [100,95,90,90,75,60], 7500, 500000, 50, "0,50", "1,00"],
  ] as const)("affiche les paramètres prévus du rang %s", async (roman, thresholds, boosters, zen, bonus, free, paid) => {
    mount();
    await screen.findByText("210 / 350");
    const selector = screen.getByRole("button", { name: new RegExp("^Ascension " + roman + " —") });
    fireEvent.click(selector);
    expect(selector).toHaveAttribute("aria-pressed", "true");
    const conditions = screen.getByRole("region", { name: "Conditions de Renaissance · " + roman });
    const rewards = screen.getByRole("region", { name: "Récompenses prévues · " + roman });
    const rarities = ["Communes", "Peu communes", "Rares", "Épiques", "Légendaires", "Mythiques"];
    rarities.forEach((rarity, index) => {
      const row = within(conditions).getByText(rarity).parentElement!;
      expect(within(row).getByText(thresholds[index] + " %")).toBeVisible();
      expect(within(row).getByText("Non évalué")).toBeVisible();
    });
    const boosterRow = within(conditions).getByText("Boosters du cycle").parentElement!;
    expect(within(boosterRow).getByText(boosters.toLocaleString("fr-FR"), { normalizer: (value) => value })).toBeVisible();
    expect(within(boosterRow).getByText("Non évalué")).toBeVisible();
    expect(within(conditions).getAllByText("Non évalué")).toHaveLength(8);
    expect(within(rewards).getByText(zen.toLocaleString("fr-FR"), { normalizer: (value) => value })).toBeVisible();
    expect(within(rewards).getByText(String(bonus))).toBeVisible();
    expect(screen.getByText(free + " %")).toBeVisible();
    expect(screen.getByText(paid + " %")).toBeVisible();
    expect(screen.getByText(/Aucune carte Manga garantie/)).toBeVisible();
    expect(screen.getByText(/Aucun tirage Manga au rang 0/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
});
